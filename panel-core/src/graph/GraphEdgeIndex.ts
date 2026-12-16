import type { Edge } from './structs/edge';

export const INVALID_VERTEX_REF = -1;

export interface GraphEdgeIndexUnitInput {
  readonly unitRef: number;
  readonly edges: readonly Edge[];
}

export interface GraphEdgeIndexRecordInput {
  readonly recordRef: number;
  readonly units: readonly GraphEdgeIndexUnitInput[];
  readonly vertexRefs: ReadonlyArray<number | undefined>;
  readonly layerIndex: number;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export class GraphEdgeIndex {
  private edgePool: Edge[] = [];
  private stagedRecordUnitOffsets: number[] = [0];
  private stagedUnitOffsets: number[] = [0];
  private stagedEdgeRecordRefs: number[] = [];
  private stagedEdgeUnitRefs: number[] = [];
  private stagedVertexOffsets: number[] = [0];
  private stagedVertexRefs: number[] = [];
  private stagedLayerIndexes: number[] = [];

  private recordUnitOffsets = new Uint32Array([0]);
  private unitOffsets = new Uint32Array([0]);
  private edgeRecordRefs = new Uint32Array();
  private edgeUnitRefs = new Uint32Array();
  private vertexOffsets = new Uint32Array([0]);
  private vertexRefs = new Int32Array();
  private layerIndexes = new Int32Array();
  private recordMetadata?: Map<number, Readonly<Record<string, unknown>>>;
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
    for (const vertexRef of input.vertexRefs) {
      this.stagedVertexRefs.push(vertexRef ?? INVALID_VERTEX_REF);
    }
    this.stagedVertexOffsets.push(this.stagedVertexRefs.length);
    this.stagedLayerIndexes.push(input.layerIndex);
    if (input.metadata) {
      (this.recordMetadata ??= new Map()).set(input.recordRef, input.metadata);
    }
  }

  finalize(): this {
    if (this.finalized) {
      return this;
    }
    this.recordUnitOffsets = Uint32Array.from(this.stagedRecordUnitOffsets);
    this.unitOffsets = Uint32Array.from(this.stagedUnitOffsets);
    this.edgeRecordRefs = Uint32Array.from(this.stagedEdgeRecordRefs);
    this.edgeUnitRefs = Uint32Array.from(this.stagedEdgeUnitRefs);
    this.vertexOffsets = Uint32Array.from(this.stagedVertexOffsets);
    this.vertexRefs = Int32Array.from(this.stagedVertexRefs);
    this.layerIndexes = Int32Array.from(this.stagedLayerIndexes);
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

  getFirstRecordEdge(recordRef: number): Edge | undefined {
    const [start, end] = this.getRecordRange(recordRef);
    return start < end ? this.edgePool[start] : undefined;
  }

  getLastRecordEdge(recordRef: number): Edge | undefined {
    const [start, end] = this.getRecordRange(recordRef);
    return start < end ? this.edgePool[end - 1] : undefined;
  }

  getRecordEdge(recordRef: number, offset: number): Edge | undefined {
    const [start, end] = this.getRecordRange(recordRef);
    const edgeRef = start + offset;
    return Number.isInteger(offset) && offset >= 0 && edgeRef < end ? this.edgePool[edgeRef] : undefined;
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

  getRecordVertexView(recordRef: number): Int32Array {
    this.ensureFinalized();
    this.assertRecordRef(recordRef);
    return this.vertexRefs.subarray(this.vertexOffsets[recordRef], this.vertexOffsets[recordRef + 1]);
  }

  getRecordLayerIndex(recordRef: number): number {
    this.assertRecordRef(recordRef);
    return (this.finalized ? this.layerIndexes : this.stagedLayerIndexes)[recordRef];
  }

  getRecordMetadata(recordRef: number): Readonly<Record<string, unknown>> | undefined {
    this.assertRecordRef(recordRef);
    return this.recordMetadata?.get(recordRef);
  }


  reset(): void {
    this.changed();
    this.edgePool = [];
    this.stagedRecordUnitOffsets = [0];
    this.stagedUnitOffsets = [0];
    this.stagedEdgeRecordRefs = [];
    this.stagedEdgeUnitRefs = [];
    this.stagedVertexOffsets = [0];
    this.stagedVertexRefs = [];
    this.stagedLayerIndexes = [];
    this.recordUnitOffsets = new Uint32Array([0]);
    this.unitOffsets = new Uint32Array([0]);
    this.edgeRecordRefs = new Uint32Array();
    this.edgeUnitRefs = new Uint32Array();
    this.vertexOffsets = new Uint32Array([0]);
    this.vertexRefs = new Int32Array();
    this.layerIndexes = new Int32Array();
    this.recordMetadata = undefined;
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
    this.stagedVertexOffsets = [];
    this.stagedVertexRefs = [];
    this.stagedLayerIndexes = [];
  }
}
