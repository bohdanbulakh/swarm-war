using System;

namespace SwarmWar.Core
{
    /// <summary>Geometry on the layout plane.</summary>
    internal static class Geometry
    {
        public static float Distance(float ax, float ay, float bx, float by)
        {
            float dx = ax - bx, dy = ay - by;
            return (float)Math.Sqrt(dx * dx + dy * dy);
        }

        public static float Distance(Node a, Node b)
        {
            return Distance(a.X, a.Y, b.X, b.Y);
        }

        /// <summary>Distance from point P to segment AB.</summary>
        public static float DistanceToSegment(float px, float py, float ax, float ay, float bx, float by)
        {
            float dx = bx - ax, dy = by - ay;
            float lengthSquared = dx * dx + dy * dy;
            float along = lengthSquared <= 0 ? 0 : Math.Max(0, Math.Min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
            return Distance(px, py, ax + dx * along, ay + dy * along);
        }

        public static bool IsCounterClockwise(float ax, float ay, float bx, float by, float cx, float cy)
        {
            return (cy - ay) * (bx - ax) > (by - ay) * (cx - ax);
        }

        public static bool SegmentsIntersect(float ax, float ay, float bx, float by, float cx, float cy, float dx, float dy)
        {
            return IsCounterClockwise(ax, ay, cx, cy, dx, dy) != IsCounterClockwise(bx, by, cx, cy, dx, dy)
                && IsCounterClockwise(ax, ay, bx, by, cx, cy) != IsCounterClockwise(ax, ay, bx, by, dx, dy);
        }
    }
}
