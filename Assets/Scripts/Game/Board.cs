using SwarmWar.Core;
using UnityEngine;

namespace SwarmWar.Game
{
    /// <summary>
    /// The game layout: 960x600 "pixels", Y axis down. In the world the layout lies on the ground (XZ plane), 1 pixel = 0.01 units.
    /// Holds the layout dimensions and the conversions between layout and world coordinates.
    /// </summary>
    internal static class Board
    {
        public const float Width = 960f, Height = 600f;
        public const float WorldUnitsPerPixel = 0.01f;

        /// <summary>How many layout pixels the decor and grass extend beyond its bounds, so the camera never sees the edge of the glade.</summary>
        public const float Overscan = 900f, GroundOverscan = 3000f;

        public const float HiveHeight = 0.49f, GuardHeight = 0.67f;
        public const float TallestNodeHeight = 0.9f;    // the tallest, level-three hive; the camera leaves room for it at the top
        public const float PickHeight = 0.2f;           // a click on a hive is resolved at half its height
        public const float BeeFlightHeight = 0.13f;
        public const float UpgradeButtonSize = 0.27f;   // diameter of the upgrade button above a hive

        /// <summary>A layout point on the ground (or at height <paramref name="height"/>). The layout's Y axis goes into the depth of the scene.</summary>
        public static Vector3 Ground(float x, float y, float height = 0)
        {
            return new Vector3((x - Width / 2) * WorldUnitsPerPixel, height, (Height / 2 - y) * WorldUnitsPerPixel);
        }

        public static Vector2 WorldToLayout(Vector3 world)
        {
            return new Vector2(world.x / WorldUnitsPerPixel + Width / 2, Height / 2 - world.z / WorldUnitsPerPixel);
        }

        public static Vector2 Position(Node node)
        {
            return new Vector2(node.X, node.Y);
        }

        public static float DistanceToSegment(Vector2 point, Vector2 segmentStart, Vector2 segmentEnd)
        {
            Vector2 segment = segmentEnd - segmentStart;
            float along = Mathf.Clamp01(Vector2.Dot(point - segmentStart, segment) / segment.sqrMagnitude);
            return Vector2.Distance(point, segmentStart + segment * along);
        }
    }
}
