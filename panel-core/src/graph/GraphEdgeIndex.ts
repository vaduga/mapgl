import type { Edge } from './structs/edge';

export interface GraphEdgeIndexUnitInput {
  readonly unitRef: number;
  readonly edges: readonly Edge[];
}

export interface HopRef {
  readonly kind: 'hop';
  readonly recordKey: string;
  readonly unit: number;
  readonly ordinal: number;
}

export interface GraphEdgeIndexRecordInput {
  readonly recordKey?: string;
  readonly recordRef: number;
  readonly units: readonly GraphEdgeIndexUnitInput[];
}

export class GraphEdgeIndex {
  private recordsByKey = new Map<string, number>();
  private edgePool: Edge[] = [];
  private stagedRecordUnitOffsets: number[] = [0];
  private stagedUnitOffsets: number[] = [0];
  private stagedEdgeRecordRefs: number[] = [];
  private stagedEdgeUnitRefs: number[] = [];

  private recordUnitOffsets = new Uint32Array([0]);
  private unitOffsets = new Uint32Array([0]);
  private edgeRecordRefs = new Uint32Array();
  private edgeUnitRefs = new Uint32Array();
  private edgeRefs = new WeakMap<Edge, number>();
  private finalized = false;
  private _revision = 0;
  private captured?: GraphEdgeIndex;
  get revision() {
    return this._revision;
  }

  /** Stable read header sharing unchanged packed arrays. Reset allocates new tables. */
  snapshot(): GraphEdgeIndex {
    this.ensureFinalized();
    if (!this.captured) {
      const copy = Object.assign(new GraphEdgeIndex(), this);
      copy.captured = undefined;
      Object.freeze(copy);
      this.captured = copy;
    }
    return this.captured;
  }

  private changed(): void {
    this._revision++;
    this.captured = undefined;
  }

  get recordCount(): number {
    return (this.finalized ? this.recordUnitOffsets : this.stagedRecordUnitOffsets).length - 1;
  }

  get unitCount(): number {
    return (this.finalized ? this.unitOffsets : this.stagedUnitOffsets).length - 1;
  }

  get edgeCount(): number {
    return this.edgePool.length;
  }

  appendRecord(input: GraphEdgeIndexRecordInput): void {
    if (this.finalized) {
      throw new Error('Cannot append to a finalized graph edge index');
    }
    if (input.recordRef !== this.recordCount) {
      throw new Error(`Expected recordRef ${this.recordCount}, received ${input.recordRef}`);
    }

    if (input.recordKey !== undefined) {
      this.recordsByKey.set(input.recordKey, input.recordRef);
    }
    for (const unit of input.units) {
      if (unit.unitRef !== this.unitCount) {
        throw new Error(`Expected unitRef ${this.unitCount}, received ${unit.unitRef}`);
      }
      unit.edges.forEach((edge) => {
        this.stagedEdgeRecordRefs.push(input.recordRef);
        this.stagedEdgeUnitRefs.push(unit.unitRef);
        this.edgePool.push(edge);
      });
      this.stagedUnitOffsets.push(this.edgePool.length);
    }

    this.stagedRecordUnitOffsets.push(this.unitCount);
  }

  finalize(): this {
    if (this.finalized) {
      return this;
    }
    this.recordUnitOffsets = Uint32Array.from(this.stagedRecordUnitOffsets);
    this.unitOffsets = Uint32Array.from(this.stagedUnitOffsets);
    this.edgeRecordRefs = Uint32Array.from(this.stagedEdgeRecordRefs);
    this.edgeUnitRefs = Uint32Array.from(this.stagedEdgeUnitRefs);
    this.edgeRefs = new WeakMap(this.edgePool.map((edge, edgeRef) => [edge, edgeRef] as const));
    this.releaseStaging();
    this.finalized = true;
    return this;
  }

  getRecordRange(recordRef: number): readonly [number, number] {
    this.assertRecordRef(recordRef);
    const recordOffsets = this.finalized ? this.recordUnitOffsets : this.stagedRecordUnitOffsets;
    const unitOffsets = this.finalized ? this.unitOffsets : this.stagedUnitOffsets;
    return [unitOffsets[recordOffsets[recordRef]], unitOffsets[recordOffsets[recordRef + 1]]];
  }

  getUnitRange(unitRef: number): readonly [number, number] {
    this.assertUnitRef(unitRef);
    const offsets = this.finalized ? this.unitOffsets : this.stagedUnitOffsets;
    return [offsets[unitRef], offsets[unitRef + 1]];
  }

  getEdge(edgeRef: number): Edge {
    this.assertEdgeRef(edgeRef);
    return this.edgePool[edgeRef];
  }

  getEdgeRef(edge: Edge): number | undefined {
    this.ensureFinalized();
    return this.edgeRefs.get(edge);
  }

  getEdgeRecordRef(edgeRef: number): number {
    this.assertEdgeRef(edgeRef);
    return (this.finalized ? this.edgeRecordRefs : this.stagedEdgeRecordRefs)[edgeRef];
  }

  getEdgeUnitRef(edgeRef: number): number {
    this.assertEdgeRef(edgeRef);
    return (this.finalized ? this.edgeUnitRefs : this.stagedEdgeUnitRefs)[edgeRef];
  }

  getEdgeSegmentOrdinal(edgeRef: number): number {
    this.assertEdgeRef(edgeRef);
    const unitRef = this.getEdgeUnitRef(edgeRef);
    const [unitStart] = this.getUnitRange(unitRef);
    return edgeRef - unitStart;
  }

  getOriginalHopOrdinal(edgeRef: number): number {
    return this.getEdge(edgeRef).data?.originalHopOrdinal ?? this.getEdgeSegmentOrdinal(edgeRef);
  }

  getHopRange(unit: number, ordinal: number): readonly [number, number] | undefined {
    if (!Number.isInteger(ordinal) || ordinal < 0 || !Number.isInteger(unit) || unit < 0 || unit >= this.unitCount) {
      return;
    }
    const [start, end] = this.getUnitRange(unit);
    let first = start;
    while (first < end && this.getOriginalHopOrdinal(first) < ordinal) {
      first++;
    }
    if (first === end || this.getOriginalHopOrdinal(first) !== ordinal) {
      return;
    }
    let last = first + 1;
    while (last < end && this.getOriginalHopOrdinal(last) === ordinal) {
      last++;
    }
    return [first, last];
  }

  resolveHop(hop: HopRef): Edge[] {
    const record = this.recordsByKey.get(hop.recordKey);
    if (record === undefined || !Number.isInteger(hop.unit) || hop.unit < 0) {
      return [];
    }
    const offsets = this.finalized ? this.recordUnitOffsets : this.stagedRecordUnitOffsets;
    const unit = offsets[record] + hop.unit;
    if (unit >= offsets[record + 1]) {
      return [];
    }
    const range = this.getHopRange(unit, hop.ordinal);
    return range ? this.edgePool.slice(...range) : [];
  }

  getFirstRecordEdge(recordRef: number): Edge | undefined {
    const [start, end] = this.getRecordRange(recordRef);
    return start < end ? this.edgePool[start] : undefined;
  }

  forEachEdge(callback: (edge: Edge, edgeRef: number) => void): void {
    this.edgePool.forEach(callback);
  }

  forEachRecordEdge(recordRef: number, callback: (edge: Edge, edgeRef: number) => void): void {
    const [start, end] = this.getRecordRange(recordRef);
    for (let edgeRef = start; edgeRef < end; edgeRef++) {
      callback(this.edgePool[edgeRef], edgeRef);
    }
  }

  forEachUnitEdge(unitRef: number, callback: (edge: Edge, edgeRef: number) => void): void {
    const [start, end] = this.getUnitRange(unitRef);
    for (let edgeRef = start; edgeRef < end; edgeRef++) {
      callback(this.edgePool[edgeRef], edgeRef);
    }
  }

  *recordEdges(recordRef: number): IterableIterator<Edge> {
    const [start, end] = this.getRecordRange(recordRef);
    for (let edgeRef = start; edgeRef < end; edgeRef++) {
      yield this.edgePool[edgeRef];
    }
  }

  reset(): void {
    this.changed();
    this.recordsByKey = new Map();
    this.edgePool = [];
    this.stagedRecordUnitOffsets = [0];
    this.stagedUnitOffsets = [0];
    this.stagedEdgeRecordRefs = [];
    this.stagedEdgeUnitRefs = [];
    this.recordUnitOffsets = new Uint32Array([0]);
    this.unitOffsets = new Uint32Array([0]);
    this.edgeRecordRefs = new Uint32Array();
    this.edgeUnitRefs = new Uint32Array();
    this.edgeRefs = new WeakMap();
    this.finalized = false;
  }

  private ensureFinalized(): void {
    if (!this.finalized) {
      this.finalize();
    }
  }

  private assertRecordRef(recordRef: number): void {
    if (!Number.isInteger(recordRef) || recordRef < 0 || recordRef >= this.recordCount) {
      throw new RangeError(`Record reference ${recordRef} is out of range`);
    }
  }

  private assertUnitRef(unitRef: number): void {
    if (!Number.isInteger(unitRef) || unitRef < 0 || unitRef >= this.unitCount) {
      throw new RangeError(`Unit reference ${unitRef} is out of range`);
    }
  }

  private assertEdgeRef(edgeRef: number): void {
    if (!Number.isInteger(edgeRef) || edgeRef < 0 || edgeRef >= this.edgePool.length) {
      throw new RangeError(`Edge reference ${edgeRef} is out of range`);
    }
  }

  private releaseStaging(): void {
    this.stagedRecordUnitOffsets = [];
    this.stagedUnitOffsets = [];
    this.stagedEdgeRecordRefs = [];
    this.stagedEdgeUnitRefs = [];
  }
}
