import { expose } from 'comlink';
import { QuadTree, type Point2D } from '../lib/spatial/quadtree';

const CITY_WORLD_BOUNDS = 140;

export interface VehicleSpatialNode {
  id: string;
  x: number;
  z: number;
  type: string | null;
}

export interface NearestVehicleResult {
  id: string | null;
  distance: number;
  type: string | null;
}

export interface VehicleSpatialWorkerApi {
  findNearest(
    nodes: VehicleSpatialNode[],
    playerX: number,
    playerZ: number,
    maxDistance: number,
  ): NearestVehicleResult;
}

class VehicleSpatialWorker implements VehicleSpatialWorkerApi {
  findNearest(
    nodes: VehicleSpatialNode[],
    playerX: number,
    playerZ: number,
    maxDistance: number,
  ) {
    if (nodes.length === 0) {
      return { id: null, distance: Number.POSITIVE_INFINITY, type: null };
    }

    const tree = new QuadTree<VehicleSpatialNode>(
      { x: 0, y: 0, halfWidth: CITY_WORLD_BOUNDS, halfHeight: CITY_WORLD_BOUNDS },
      8,
      0,
      8,
    );

    for (const node of nodes) {
      tree.insert({ x: node.x, y: node.z, payload: node });
    }

    const searchHalfSize = Math.max(2, maxDistance);
    const nearby = tree.queryRange({
      x: playerX,
      y: playerZ,
      halfWidth: searchHalfSize,
      halfHeight: searchHalfSize,
    });

    const candidates = nearby.length > 0 ? nearby : nodes.map<Point2D<VehicleSpatialNode>>((node) => ({
      x: node.x,
      y: node.z,
      payload: node,
    }));

    let bestNode: VehicleSpatialNode | null = null;
    let bestDist = Number.POSITIVE_INFINITY;

    for (const point of candidates) {
      const dx = point.x - playerX;
      const dz = point.y - playerZ;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < bestDist) {
        bestDist = dist;
        bestNode = point.payload;
      }
    }

    if (!bestNode) {
      return { id: null, distance: Number.POSITIVE_INFINITY, type: null };
    }

    return {
      id: bestNode.id,
      distance: bestDist,
      type: bestNode.type,
    };
  }
}

expose(new VehicleSpatialWorker());
