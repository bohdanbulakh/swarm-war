using SwarmWar.Core;
using UnityEngine;

namespace SwarmWar.Game
{
    /// <summary>
    /// Orthographic camera and sun. The view angle follows the window's shape (see <see cref="Views"/>).
    /// Knows how to convert a screen point into layout coordinates.
    /// </summary>
    internal class CameraRig
    {
        private struct ViewAngle
        {
            public float MinAspect, Pitch, Yaw;
            public float FigureYaw;     // turn of the hive and nest models: their front faces the camera at an angle on desktop, straight on otherwise
        }

        // From wide to narrow; the first one whose MinAspect the window reaches is used. The angles were chosen so that
        // each fits the levels largest in its range of aspect ratios. Yaw 90 turns the layout's long side up the screen:
        // the player (always on the left of the layout) ends up at the bottom, the enemies at the top.
        private static readonly ViewAngle[] Views =
        {
            new ViewAngle { MinAspect = 1.05f, Pitch = 35.264f, Yaw = 45f, FigureYaw = 0f },   // desktop: classic isometry, cube angles of 120°
            new ViewAngle { MinAspect = 0.85f, Pitch = 45f, Yaw = 60f, FigureYaw = 60f },      // square window
            new ViewAngle { MinAspect = 0.72f, Pitch = 50f, Yaw = 70f, FigureYaw = 70f },      // tablet held upright
            new ViewAngle { MinAspect = 0f, Pitch = 60f, Yaw = 90f, FigureYaw = 90f },         // phone: the map stands upright, seen steeply from above
        };

        private const float SunPitch = 55f, SunYawFromView = -65f;   // the sun keeps the same angle to the view

        /// <summary>Fraction of the screen height taken by the HUD at the top; GameUi sets it, as the HUD takes two rows on a narrow screen.</summary>
        public float HudShare = 36f / 600f;

        /// <summary>Fraction of the screen height kept free at the bottom for messages (on a narrow screen, where they wrap).</summary>
        public float BottomShare;

        /// <summary>Index of the view angle in use; changes when the window changes shape.</summary>
        public int View { get; private set; } = -1;

        /// <summary>Turn around the vertical for the hive and nest models in the current view (their front is -Z in the model files).</summary>
        public float FigureYaw => Views[Mathf.Max(View, 0)].FigureYaw;

        // What must fit in the frame: points on the ground with the figure's radius and height (in world units).
        private struct FocusPoint
        {
            public Vector3 Position;
            public float Radius, Height;
        }

        private const float NodeRadius = 0.42f;         // half the width of a hive or flower bed including its label
        private const float LabelHeight = 0.3f;         // room above the figure for the number and level marks
        private const float FlowerHeight = 0.5f;

        private readonly System.Collections.Generic.List<FocusPoint> focus = new System.Collections.Generic.List<FocusPoint>();

        public readonly Camera Camera;
        public readonly Light Sun;
        public Transform Transform => Camera.transform;

        public CameraRig()
        {
            Camera = Camera.main;
            if (Camera == null)
            {
                Camera = new GameObject("Main Camera").AddComponent<Camera>();
                Camera.tag = "MainCamera";
            }
            Camera.orthographic = true;
            Camera.clearFlags = CameraClearFlags.SolidColor;
            Camera.backgroundColor = Palette.Background;
            Camera.nearClipPlane = 0.1f;
            Camera.farClipPlane = 80f;
            Sun = SetUpSun();
            Fit();
        }

        /// <summary>
        /// Zooms the camera in on the level: all nodes, rocks and webs must fit in the frame, and nothing extra.
        /// We compute from the nodes themselves rather than their bounding rectangle: the camera is rotated, and the rectangle's corners are empty grass.
        /// </summary>
        public void Focus(LevelData level)
        {
            focus.Clear();
            foreach (var node in level.nodes)
                Include(node.x, node.y, NodeRadius, node.kind == "flower" ? FlowerHeight : Board.TallestNodeHeight + LabelHeight);
            foreach (var rock in level.rocks)
            {
                Include(rock.x1, rock.y1, 0.15f, 0.2f);
                Include(rock.x2, rock.y2, 0.15f, 0.2f);
            }
            foreach (var web in level.webs) Include(web.x, web.y, web.radius * Board.WorldUnitsPerPixel, 0);
            Fit();
        }

        private void Include(float x, float y, float radius, float height)
        {
            focus.Add(new FocusPoint { Position = Board.Ground(x, y), Radius = radius, Height = height });
        }

        /// <summary>
        /// Picks the view angle for the window's shape and places the camera so that everything needed fits below the HUD.
        /// Returns true when the view angle has changed.
        /// </summary>
        public bool Fit()
        {
            int view = 0;
            while (Camera.aspect < Views[view].MinAspect) view++;
            bool changed = view != View;
            View = view;
            ViewAngle angle = Views[view];
            if (changed && Sun != null) Sun.transform.rotation = Quaternion.Euler(SunPitch, angle.Yaw + SunYawFromView, 0);

            Quaternion rotation = Quaternion.Euler(angle.Pitch, angle.Yaw, 0);
            Vector3 right = rotation * Vector3.right, up = rotation * Vector3.up, forward = rotation * Vector3.forward;
            float groundTilt = Mathf.Sin(angle.Pitch * Mathf.Deg2Rad);    // how many times a circle on the ground is flattened on screen

            if (focus.Count == 0)
            {
                // Before the level starts, show the whole layout.
                foreach (float x in new[] { 0f, Board.Width })
                foreach (float y in new[] { 0f, Board.Height })
                    Include(x, y, 0, Board.TallestNodeHeight);
            }

            float minX = float.MaxValue, maxX = float.MinValue, minY = float.MaxValue, maxY = float.MinValue;
            foreach (var point in focus)
            {
                float screenX = Vector3.Dot(point.Position, right), screenY = Vector3.Dot(point.Position, up);
                minX = Mathf.Min(minX, screenX - point.Radius);
                maxX = Mathf.Max(maxX, screenX + point.Radius);
                minY = Mathf.Min(minY, screenY - point.Radius * groundTilt);
                maxY = Mathf.Max(maxY, screenY + point.Radius * groundTilt + point.Height * up.y);
            }

            float usableShare = 1 - HudShare - BottomShare;
            float size = Mathf.Max((maxY - minY) / 2 / usableShare, (maxX - minX) / 2 / Camera.aspect);
            Vector3 center = right * (minX + maxX) / 2 + up * ((minY + maxY) / 2 + size * (HudShare - BottomShare));

            Camera.orthographicSize = size;
            Camera.transform.SetPositionAndRotation(center - forward * 30f, rotation);
            return changed;
        }

        /// <summary>The layout point under the cursor, looking at the horizontal plane at height <paramref name="height"/>.</summary>
        public Vector2 ScreenToLayout(Vector2 guiMouse, float height)
        {
            Ray ray = Camera.ScreenPointToRay(new Vector3(guiMouse.x, Screen.height - guiMouse.y, 0));
            float distance = (height - ray.origin.y) / ray.direction.y;
            return Board.WorldToLayout(ray.origin + ray.direction * distance);
        }

        private static Light SetUpSun()
        {
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Flat;
            RenderSettings.ambientLight = Palette.Ambient;

            Light sun = Object.FindAnyObjectByType<Light>();
            if (sun == null) sun = new GameObject("Sun").AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.color = Palette.Sunlight;
            sun.intensity = 1.05f;
            sun.shadows = LightShadows.Soft;
            sun.shadowStrength = 0.55f;
            return sun;
        }
    }
}
