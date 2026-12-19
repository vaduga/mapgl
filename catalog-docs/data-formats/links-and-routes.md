---
title: "Links and routes"
description: "Model direct links, parallel links, and routes that span several rows."
sidebar_position: 2
---

## Edge key behavior

Mapgl groups links by edge key within the source namespace. If two links start in the same namespace and reach the same target ID in different namespaces, give them distinct **Edge ID** values. The inferred key contains the endpoint IDs only.

| Case                                                  | Edge key                        | Result                                                                                                 |
| ----------------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------ |
| No **Edge ID** configured                             | `Vertex A + "-" + final target` | the first row for the inferred key supplies the link properties and route. Later rows with that key do not create or update the link |
| **Edge ID** configured with unique values             | **Edge ID** value               | each unique value creates a separate link or routed multi-hop edge with its own row properties         |
| **Edge ID** configured but repeated for a direct link | repeated **Edge ID** value      | repeating a direct A-to-B link does not form a continuous route and can trigger a conflicting-edge diagnostic                                                              |
| **Edge ID** repeated across valid ordered route rows  | repeated **Edge ID** value      | continuous rows display as one route; each row keeps properties on its corresponding displayed portion |
| **Edge ID** configured but empty                      | `Vertex A + "-" + final target` | same as no **Edge ID** for that row                                                                    |

## Vertex B path rules

For a direct link, supply the target node ID in **Vertex B**. For a routed link, supply the full path as an array or a JSON array string. Start with the **Vertex A** ID and end with the final target ID.

- In graph mode, use node IDs for intermediate stops. In Geo mode, you can also include coordinate waypoints.
- Mapgl skips unresolved intermediate nodes and retains the rest of the route.
- Mapgl skips malformed paths and paths with an unresolved source or final target.

Each example below is independent. Include node records for B and C as needed. For the Geo route, also supply coordinates for A and B.

```text
# Direct target
Vertex A=A, Vertex B=B

# Graph route through intermediate nodes
Vertex A=A, Vertex B=["A", "B", "C"], Edge ID=route-1

# Geo route through a longitude/latitude waypoint
Vertex A=A, Vertex B=["A", [15, 55], "B"], Edge ID=geo-route-1
```

## Parallel link rules

- Parallel links require unique **Edge ID** values.
- Parallel links are auto-layouted as separate paths.
- Properties for parallel links are taken from each data record individually.
- Per-link metrics, labels, widths, and colors may differ across parallel links.
- In the open source panel, parallel edge offset rendering is available in abstract node graph mode.

## Ordered multi-row route rules

Trace and service-dependency data can describe one route across multiple rows:

- **Vertex A** identifies the starting service or node for each row.
- **Vertex B** identifies that row's direct target or route.
- **Edge ID** identifies the complete trace branch or logical route.
- Rows sharing that identity must be adjacent in the dataframe and remain in data source order.
- Each later row must start with the same node ID and namespace where the preceding row ended.
- Styling, metrics, and tooltip fields from each row remain associated with the corresponding displayed route portion.
- In the routed node graph, each row’s path supplies its own middle and endpoint label positions, including when that path spans several hops or namespaces.
- Parallel links that must remain separate use different **Edge ID** values.

Example:

```text
Vertex A        Vertex B            Edge ID   duration_ms status
api-gateway     payment-service     trace-42  18          ok
payment-service postgres-primary    trace-42  41          warn
postgres-primary
```

The last row supplies the destination node. The first two rows form one ordered route because they are consecutive and connect at `payment-service`. A repeated-ID row that does not continue end-to-start is unsupported input and is reported as a graph-data issue. Do not rely on how invalid groups are recovered or presented.
