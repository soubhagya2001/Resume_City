export interface Point2D<TPayload = unknown> {
  x: number;
  y: number;
  payload: TPayload;
}

export interface Rect {
  x: number;
  y: number;
  halfWidth: number;
  halfHeight: number;
}

function contains(rect: Rect, x: number, y: number) {
  return (
    x >= rect.x - rect.halfWidth &&
    x <= rect.x + rect.halfWidth &&
    y >= rect.y - rect.halfHeight &&
    y <= rect.y + rect.halfHeight
  );
}

function intersects(a: Rect, b: Rect) {
  return !(
    a.x + a.halfWidth < b.x - b.halfWidth ||
    a.x - a.halfWidth > b.x + b.halfWidth ||
    a.y + a.halfHeight < b.y - b.halfHeight ||
    a.y - a.halfHeight > b.y + b.halfHeight
  );
}

export class QuadTree<TPayload = unknown> {
  private readonly capacity: number;
  private readonly depth: number;
  private readonly maxDepth: number;
  private readonly boundary: Rect;
  private points: Point2D<TPayload>[] = [];
  private children: [QuadTree<TPayload>, QuadTree<TPayload>, QuadTree<TPayload>, QuadTree<TPayload>] | null = null;

  constructor(boundary: Rect, capacity = 8, depth = 0, maxDepth = 8) {
    this.boundary = boundary;
    this.capacity = capacity;
    this.depth = depth;
    this.maxDepth = maxDepth;
  }

  insert(point: Point2D<TPayload>): boolean {
    if (!contains(this.boundary, point.x, point.y)) {
      return false;
    }

    if (this.points.length < this.capacity || this.depth >= this.maxDepth) {
      this.points.push(point);
      return true;
    }

    if (!this.children) {
      this.subdivide();
    }

    return this.children!.some((child) => child.insert(point));
  }

  queryRange(range: Rect, out: Point2D<TPayload>[] = []): Point2D<TPayload>[] {
    if (!intersects(this.boundary, range)) {
      return out;
    }

    for (const point of this.points) {
      if (contains(range, point.x, point.y)) {
        out.push(point);
      }
    }

    if (this.children) {
      for (const child of this.children) {
        child.queryRange(range, out);
      }
    }

    return out;
  }

  clear() {
    this.points = [];
    if (this.children) {
      for (const child of this.children) {
        child.clear();
      }
    }
    this.children = null;
  }

  private subdivide() {
    const hw = this.boundary.halfWidth / 2;
    const hh = this.boundary.halfHeight / 2;

    this.children = [
      new QuadTree<TPayload>({ x: this.boundary.x - hw, y: this.boundary.y - hh, halfWidth: hw, halfHeight: hh }, this.capacity, this.depth + 1, this.maxDepth),
      new QuadTree<TPayload>({ x: this.boundary.x + hw, y: this.boundary.y - hh, halfWidth: hw, halfHeight: hh }, this.capacity, this.depth + 1, this.maxDepth),
      new QuadTree<TPayload>({ x: this.boundary.x - hw, y: this.boundary.y + hh, halfWidth: hw, halfHeight: hh }, this.capacity, this.depth + 1, this.maxDepth),
      new QuadTree<TPayload>({ x: this.boundary.x + hw, y: this.boundary.y + hh, halfWidth: hw, halfHeight: hh }, this.capacity, this.depth + 1, this.maxDepth),
    ];
  }
}
