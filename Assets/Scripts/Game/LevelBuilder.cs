using System.Collections.Generic;
using SwarmWar.Core;
using UnityEngine;

namespace SwarmWar.Game
{
    /// <summary>
    /// Builds the level scene: the clearing, rocks, web, decorations and node figures.
    /// Where a ready-made model exists in Resources/Models it is placed; otherwise the figure is assembled from primitives.
    /// </summary>
    internal class LevelBuilder
    {
        private const float HiveModelWidth = 0.5f, GuardModelWidth = 0.34f;
        private const int DecorationAttempts = 1100;    // decorations are scattered beyond the layout too

        private readonly ViewKit kit;
        private readonly Balance balance;
        private readonly CameraRig cameraRig;
        private readonly Transform camera;
        private Transform root;

        public LevelBuilder(ViewKit kit, Balance balance, CameraRig cameraRig)
        {
            this.kit = kit;
            this.balance = balance;
            this.cameraRig = cameraRig;
            camera = cameraRig.Transform;
        }

        /// <summary>Creates the level root with all the surroundings and adds the node views to <paramref name="nodeViews"/>.</summary>
        public Transform Build(LevelData level, int levelIndex, SwarmSim simulation, List<NodeView> nodeViews)
        {
            root = new GameObject("Level").transform;

            BuildGround(level.season);
            foreach (var web in level.webs) BuildWeb(web);
            for (int i = 0; i < level.rocks.Length; i++) BuildRockWall(level.rocks[i], i);
            ScatterBushes(level, levelIndex);
            ScatterTrees(level, levelIndex);

            foreach (var node in simulation.Nodes) nodeViews.Add(BuildNodeView(node));
            return root;
        }

        // ---------- environment ----------
        private const int WebPosts = 4, WebRings = 8, WebSegments = 32;
        private const float WebCenterHeight = 0.07f, WebPostHeight = 0.34f, WebSagHeight = 0.15f;
        private static readonly Color Twig = Palette.Hex("7a5230"), Spider = Palette.Hex("2a2320");

        /// <summary>
        /// A web stretched over four twigs: raised near the twigs, sagging between them, with the center lying
        /// below the bees' flight height — so bees fly through it. A pale patch of the slow-down zone stays on the ground.
        /// </summary>
        private void BuildWeb(WebData web)
        {
            float radius = web.radius * Board.WorldUnitsPerPixel;
            kit.NewGroundSprite(root, kit.Circle, Board.Ground(web.x, web.y, 0.006f), radius * 2, new Color(1, 1, 1, 0.16f), 0);

            Transform anchor = Place(Board.Ground(web.x, web.y));
            anchor.localRotation = Quaternion.Euler(0, (web.x + web.y) % 90, 0);

            var threads = new GameObject("web");
            threads.transform.SetParent(anchor, false);
            threads.AddComponent<MeshFilter>().sharedMesh = WebMesh(radius);
            var renderer = threads.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = new Material(kit.SpriteMaterial) { mainTexture = kit.Web.texture, color = new Color(1, 1, 1, 0.92f) };
            renderer.sortingOrder = 3;
            renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows = false;

            // The twigs holding the web: tilted slightly outward.
            for (int post = 0; post < WebPosts; post++)
            {
                float angle = 2 * Mathf.PI * post / WebPosts;
                var outward = new Vector3(Mathf.Cos(angle), 0, Mathf.Sin(angle));
                float length = WebPostHeight + 0.05f;
                MeshRenderer twig = kit.NewMesh(anchor, kit.Cylinder, outward * radius + Vector3.up * length / 2, new Vector3(0.022f, length / 2, 0.022f), Twig);
                twig.transform.localRotation = Quaternion.AngleAxis(-9f, Vector3.Cross(outward, Vector3.up));
            }

            // The spider in the center.
            kit.NewMesh(anchor, kit.Sphere, new Vector3(0, WebCenterHeight + 0.025f, 0), new Vector3(0.075f, 0.055f, 0.075f), Spider);
            kit.NewMesh(anchor, kit.Sphere, new Vector3(0.045f, WebCenterHeight + 0.02f, 0), Vector3.one * 0.04f, Spider);
        }

        /// <summary>Web mesh: a disc of rings whose edge is raised near the twigs and sags between them.</summary>
        private static Mesh WebMesh(float radius)
        {
            var vertices = new List<Vector3>();
            var uv = new List<Vector2>();
            var triangles = new List<int>();
            for (int ring = 0; ring <= WebRings; ring++)
            {
                float share = ring / (float)WebRings;
                for (int segment = 0; segment <= WebSegments; segment++)
                {
                    float angle = 2 * Mathf.PI * segment / WebSegments;
                    float nearPost = 0.5f + 0.5f * Mathf.Cos(WebPosts * angle);      // 1 at a twig, 0 midway between them
                    float rimHeight = Mathf.Lerp(WebSagHeight, WebPostHeight, nearPost * nearPost);
                    float height = Mathf.Lerp(WebCenterHeight, rimHeight, share * share);
                    var direction = new Vector2(Mathf.Cos(angle), Mathf.Sin(angle));
                    vertices.Add(new Vector3(direction.x * radius * share, height, direction.y * radius * share));
                    uv.Add(Vector2.one * 0.5f + direction * share * 0.5f);
                }
            }
            int perRing = WebSegments + 1;
            for (int ring = 0; ring < WebRings; ring++)
            for (int segment = 0; segment < WebSegments; segment++)
            {
                int inner = ring * perRing + segment, outer = inner + perRing;
                triangles.AddRange(new[] { inner, outer, inner + 1, inner + 1, outer, outer + 1 });
            }
            var mesh = new Mesh { name = "web" };
            mesh.SetVertices(vertices);
            mesh.SetUVs(0, uv);
            mesh.SetTriangles(triangles, 0);
            mesh.RecalculateBounds();
            return mesh;
        }

        /// <summary>The clearing — a grass slab much larger than the layout, so its edges stay out of frame.</summary>
        private void BuildGround(string season)
        {
            float width = (Board.Width + Board.GroundOverscan * 2) * Board.WorldUnitsPerPixel, depth = (Board.Height + Board.GroundOverscan * 2) * Board.WorldUnitsPerPixel;
            kit.NewMesh(root, kit.Cube, new Vector3(0, -0.1f, 0), new Vector3(width, 0.2f, depth), Palette.Season(season), false);
        }

        /// <summary>Stone wall — a row of boulders along a segment.</summary>
        private void BuildRockWall(RockData rock, int seed)
        {
            var random = new System.Random(seed * 7919 + 13);
            Vector3 start = Board.Ground(rock.x1, rock.y1), end = Board.Ground(rock.x2, rock.y2);
            int count = Mathf.Max(2, Mathf.CeilToInt(Vector3.Distance(start, end) / 0.1f) + 1);
            for (int i = 0; i < count; i++)
            {
                Transform boulder = Place(Vector3.Lerp(start, end, i / (count - 1f)));
                boulder.localRotation = Quaternion.Euler(0, random.Next(360), 0);
                if (kit.TryModel("rock", boulder, 0.15f + (float)random.NextDouble() * 0.07f, random.Next()) != null) continue;
                float size = 0.13f + (float)random.NextDouble() * 0.08f;
                Color shade = Color.Lerp(Palette.RockDark, Palette.RockLight, (float)random.NextDouble());
                Vector3 jitter = new Vector3((float)random.NextDouble() - 0.5f, 0, (float)random.NextDouble() - 0.5f) * 0.04f;
                kit.NewMesh(boulder, kit.Sphere, jitter + Vector3.up * size * 0.3f, new Vector3(size, size * 0.75f, size), shade);
            }
        }

        /// <summary>Decorations (bushes, grass, mushrooms) wherever there are no nodes, rocks or web. The placement is fixed for each level.</summary>
        private void ScatterBushes(LevelData level, int seed)
        {
            var random = new System.Random(seed + 101);
            for (int attempt = 0; attempt < DecorationAttempts; attempt++)
            {
                var point = new Vector2(
                    (float)random.NextDouble() * (Board.Width + Board.Overscan * 2) - Board.Overscan,
                    (float)random.NextDouble() * (Board.Height + Board.Overscan * 2) - Board.Overscan);
                if (!IsFreeForDecoration(level, point)) continue;

                Transform bush = Place(Board.Ground(point.x, point.y));
                bush.localRotation = Quaternion.Euler(0, random.Next(360), 0);
                if (kit.TryModel("decor", bush, 0.13f + (float)random.NextDouble() * 0.11f, random.Next()) != null) continue;
                Color green = Color.Lerp(Palette.BushDark, Palette.BushLight, (float)random.NextDouble());
                int blobs = 2 + random.Next(2);
                for (int blob = 0; blob < blobs; blob++)
                {
                    float size = 0.09f + (float)random.NextDouble() * 0.07f;
                    var offset = new Vector3((float)random.NextDouble() - 0.5f, 0, (float)random.NextDouble() - 0.5f) * 0.12f;
                    kit.NewMesh(bush, kit.Sphere, offset + Vector3.up * size * 0.35f, new Vector3(size, size * 0.8f, size), green);
                }
            }
        }

        // ---------- forest edge ----------
        private const int TreeAttempts = 2600;
        private const float TreeClearance = 105f;        // trees don't grow any closer to the field (in layout pixels)
        private const float DenseForestDistance = 420f;  // the forest becomes dense from here on
        private const float TreeSpacing = 62f;
        private const float FirHeightPerWidth = 2.9f, LeafHeightPerWidth = 2.3f;   // the tallest models from tools/make_trees.py

        /// <summary>
        /// The forest around the clearing. Trees neither enter the field nor hide it from the camera: before planting
        /// a tree we check that behind it (for the length of its on-screen "shadow") there are no nodes or routes.
        /// Near the field the trees stand alone; farther out the forest thickens. Firs and broadleaf trees grow in groves rather than mixed together.
        /// </summary>
        private void ScatterTrees(LevelData level, int seed)
        {
            if (!kit.HasModel("tree_fir") && !kit.HasModel("tree_leaf")) return;

            var random = new System.Random(seed + 303);
            // Where the treetop "falls" on the ground for the camera: the view direction projected onto the ground.
            Vector3 look = camera.forward;
            Vector2 awayFromCamera = new Vector2(look.x, -look.z).normalized;
            float shadowPerHeight = new Vector2(look.x, look.z).magnitude / Mathf.Max(0.01f, -look.y) / Board.WorldUnitsPerPixel;
            var planted = new List<Vector2>();

            for (int attempt = 0; attempt < TreeAttempts; attempt++)
            {
                var point = new Vector2(
                    (float)random.NextDouble() * (Board.Width + Board.Overscan * 2) - Board.Overscan,
                    (float)random.NextDouble() * (Board.Height + Board.Overscan * 2) - Board.Overscan);
                float sizeRoll = (float)random.NextDouble(), densityRoll = (float)random.NextDouble();
                int variant = random.Next();

                float distance = DistanceToPlayArea(level, point);
                if (distance < TreeClearance) continue;
                float density = Mathf.Lerp(0.12f, 1f, Mathf.InverseLerp(TreeClearance, DenseForestDistance, distance));
                if (densityRoll > density) continue;

                // Smooth noise splits the forest into groves: broadleaf trees where it is high, firs elsewhere.
                bool isLeafy = Mathf.PerlinNoise(point.x * 0.0035f + seed * 7.3f, point.y * 0.0035f + 11.1f) > 0.58f;
                string model = isLeafy ? "tree_leaf" : "tree_fir";
                if (!kit.HasModel(model)) model = isLeafy ? "tree_fir" : "tree_leaf";
                float width = (model == "tree_fir" ? 0.5f : 0.62f) * Mathf.Lerp(0.8f, 1.3f, sizeRoll);
                float height = width * (model == "tree_fir" ? FirHeightPerWidth : LeafHeightPerWidth);

                // On screen a tree extends upward, i.e. it covers the ground behind it. The field must not be there.
                bool hidesField = false;
                float shadow = height * shadowPerHeight;
                for (float along = 30f; along < shadow + 30f && !hidesField; along += 30f)
                    hidesField = DistanceToPlayArea(level, point + awayFromCamera * along) < 50f;
                if (hidesField) continue;

                if (planted.Exists(other => Vector2.Distance(other, point) < TreeSpacing)) continue;
                planted.Add(point);

                Transform tree = Place(Board.Ground(point.x, point.y));
                tree.localRotation = Quaternion.Euler(0, variant % 360, 0);
                kit.TryModel(model, tree, width, variant);
            }
        }

        /// <summary>Distance from a point to the playing field: to the nodes, the straight lines between them, the rocks and the web.</summary>
        private static float DistanceToPlayArea(LevelData level, Vector2 point)
        {
            float nearest = float.MaxValue;
            for (int a = 0; a < level.nodes.Length; a++)
            {
                var from = new Vector2(level.nodes[a].x, level.nodes[a].y);
                nearest = Mathf.Min(nearest, Vector2.Distance(point, from));
                for (int b = a + 1; b < level.nodes.Length; b++)
                    nearest = Mathf.Min(nearest, Board.DistanceToSegment(point, from, new Vector2(level.nodes[b].x, level.nodes[b].y)));
            }
            foreach (var rock in level.rocks)
                nearest = Mathf.Min(nearest, Board.DistanceToSegment(point, new Vector2(rock.x1, rock.y1), new Vector2(rock.x2, rock.y2)));
            foreach (var web in level.webs)
                nearest = Mathf.Min(nearest, Vector2.Distance(point, new Vector2(web.x, web.y)) - web.radius);
            return nearest;
        }

        private static bool IsFreeForDecoration(LevelData level, Vector2 point)
        {
            foreach (var node in level.nodes)
                if (Vector2.Distance(point, new Vector2(node.x, node.y)) < 75f) return false;
            foreach (var rock in level.rocks)
                if (Board.DistanceToSegment(point, new Vector2(rock.x1, rock.y1), new Vector2(rock.x2, rock.y2)) < 25f) return false;
            foreach (var web in level.webs)
                if (Vector2.Distance(point, new Vector2(web.x, web.y)) < web.radius + 10f) return false;

            // Don't put bushes on the straight lines between nodes, so they aren't mistaken for routes.
            for (int a = 0; a < level.nodes.Length; a++)
            for (int b = a + 1; b < level.nodes.Length; b++)
            {
                var from = new Vector2(level.nodes[a].x, level.nodes[a].y);
                var to = new Vector2(level.nodes[b].x, level.nodes[b].y);
                if (Board.DistanceToSegment(point, from, to) < 22f) return false;
            }
            return true;
        }

        // ---------- nodes ----------
        private NodeView BuildNodeView(Node node)
        {
            var view = new NodeView();
            Transform anchor = Place(Board.Ground(node.X, node.Y));
            view.Body = new GameObject("body").transform;
            view.Body.SetParent(anchor, false);
            view.Billboard = new GameObject("billboard").transform;
            view.Billboard.SetParent(anchor, false);
            view.Billboard.rotation = camera.rotation;

            if (node.IsFlower)
            {
                BuildFlowerBed(view, node);
                view.Billboard.localPosition = Vector3.up * 0.34f;
                view.Label = kit.NewText(view.Billboard, Vector3.zero, 0.026f, Color.white, 7);
                return view;
            }

            view.ClumpGlow = kit.NewGroundSprite(anchor, kit.Circle, Vector3.up * 0.008f, 0.9f, new Color(1f, 0.47f, 0.08f, 0.55f), 3);
            if (node.IsGuard)
            {
                DrawGuardRange(node);
                BuildGuardNest(view);
            }
            else BuildHive(view);

            view.CountShadow = kit.NewText(view.Billboard, new Vector3(0.012f, -0.012f, 0.01f), 0.04f, new Color(0, 0, 0, 0.75f), 6);
            view.CountText = kit.NewText(view.Billboard, Vector3.zero, 0.04f, Color.white, 7);
            view.LevelPips = new SpriteRenderer[SwarmSim.MaxHiveLevel];
            for (int pip = 0; pip < SwarmSim.MaxHiveLevel; pip++)
                view.LevelPips[pip] = kit.NewSprite(view.Billboard, kit.Circle, new Vector3((pip - 1) * 0.1f, 0.15f, 0), 0.075f, Palette.HoneyCarrier, 7);
            // Upgrade button: a green circle with an up arrow, to the right of the bee count.
            view.UpgradeButton = new GameObject("upgrade").transform;
            view.UpgradeButton.SetParent(view.Billboard, false);
            view.UpgradeButton.localPosition = new Vector3(0.3f, 0.09f, 0);
            kit.NewSprite(view.UpgradeButton, kit.Circle, Vector3.zero, Board.UpgradeButtonSize, Palette.UpgradeBadgeEdge, 8);
            kit.NewSprite(view.UpgradeButton, kit.Circle, Vector3.zero, Board.UpgradeButtonSize * 0.84f, Palette.UpgradeBadge, 9);
            kit.NewSprite(view.UpgradeButton, kit.Arrow, Vector3.zero, Board.UpgradeButtonSize * 0.56f, Color.white, 10);
            view.UpgradeButton.gameObject.SetActive(false);
            return view;
        }

        /// <summary>Skep hive: a stack of woven rings narrowing toward the top, with an entrance at the front.</summary>
        private void BuildHive(NodeView view)
        {
            if (TryLevelModels(view)) return;
            if (TryTeamModel(view, "hive", HiveModelWidth)) return;

            const int rings = 5;
            const float baseRadius = 0.27f, ringHeight = 0.085f;
            for (int ring = 0; ring < rings; ring++)
            {
                float t = ring / (float)rings;
                float radius = baseRadius * (1 - 0.55f * t * t);
                var renderer = kit.NewMesh(view.Body, kit.Cylinder, Vector3.up * (ring * 0.083f + ringHeight / 2),
                    new Vector3(radius * 2, ringHeight / 2, radius * 2), Color.white);
                view.AddTeamPart(renderer, ring % 2 == 0 ? 1f : 0.84f);
            }
            view.AddTeamPart(kit.NewMesh(view.Body, kit.Sphere, Vector3.up * 0.42f, Vector3.one * 0.15f, Color.white), 0.92f);

            // Turn the entrance toward the camera so it is visible.
            Vector3 towardCamera = -Vector3.ProjectOnPlane(camera.forward, Vector3.up).normalized;
            var entrance = kit.NewMesh(view.Body, kit.Cylinder, towardCamera * (baseRadius - 0.005f) + Vector3.up * 0.055f,
                new Vector3(0.13f, 0.012f, 0.08f), Palette.Dark, false);
            entrance.transform.localRotation = Quaternion.FromToRotation(Vector3.up, towardCamera);
            view.Billboard.localPosition = Vector3.up * (Board.HiveHeight + 0.12f);
        }

        /// <summary>Guard nest: the tower model from Models/guard, or a striped nest on a stump if it is missing.</summary>
        private void BuildGuardNest(NodeView view)
        {
            view.Billboard.localPosition = Vector3.up * (Board.GuardHeight + 0.1f);
            if (TryTeamModel(view, "guard", GuardModelWidth))
            {
                view.ModelHeight = ViewKit.HeightOf(view.Body.gameObject, view.Body);
                return;
            }

            kit.NewMesh(view.Body, kit.Cylinder, Vector3.up * 0.1f, new Vector3(0.18f, 0.1f, 0.18f), Palette.Stump);
            const float nestCenter = 0.42f, nestHalfHeight = 0.25f, nestRadius = 0.21f;
            view.AddTeamPart(kit.NewMesh(view.Body, kit.Sphere, Vector3.up * nestCenter,
                new Vector3(nestRadius * 2, nestHalfHeight * 2, nestRadius * 2), Color.white), 1f);
            foreach (float offset in new[] { -0.1f, 0f, 0.1f })
            {
                float ratio = offset / nestHalfHeight;
                float radius = nestRadius * Mathf.Sqrt(1 - ratio * ratio) + 0.006f;
                kit.NewMesh(view.Body, kit.Cylinder, Vector3.up * (nestCenter + offset), new Vector3(radius * 2, 0.012f, radius * 2), Palette.Dark);
            }
        }

        /// <summary>Places a ready-made model if there is one and marks its "team" parts for tinting.</summary>
        private bool TryTeamModel(NodeView view, string modelName, float width)
        {
            GameObject model = kit.TryModel(modelName, view.Body, width);
            if (model == null) return false;
            view.TeamParts.AddRange(ViewKit.TeamParts(model));
            FaceCamera(view);
            return true;
        }

        /// <summary>
        /// If Models/hive has a separate model for each level (alphabetically: the first is level 1), places them all;
        /// LevelView shows the one matching the hive's level.
        /// </summary>
        private bool TryLevelModels(NodeView view)
        {
            if (kit.ModelCount("hive") < SwarmSim.MaxHiveLevel) return false;

            view.LevelModels = new GameObject[SwarmSim.MaxHiveLevel];
            view.LevelHeights = new float[SwarmSim.MaxHiveLevel];
            for (int level = 0; level < SwarmSim.MaxHiveLevel; level++)
            {
                GameObject model = kit.TryModel("hive", view.Body, HiveModelWidth, level);
                view.TeamParts.AddRange(ViewKit.TeamParts(model));
                view.LevelModels[level] = model;
                view.LevelHeights[level] = ViewKit.HeightOf(model, view.Body);
            }
            FaceCamera(view);
            return true;
        }

        /// <summary>Turns a node's model so that its front (the entrance) looks at the camera.</summary>
        private void FaceCamera(NodeView view)
        {
            view.Body.localRotation = Quaternion.Euler(0, cameraRig.FigureYaw, 0);
        }

        /// <summary>
        /// Flower bed: a dirt disc and five flowers. Model flowers come from Models/flower (from Models/flower_rare for flower beds
        /// with double honey) and disappear when the flower bed finishes blooming; procedural flowers' petals turn grey instead.
        /// </summary>
        private void BuildFlowerBed(NodeView view, Node node)
        {
            const int flowerCount = 5;
            view.Bed = kit.NewMesh(view.Body, kit.Cylinder, Vector3.up * 0.02f, new Vector3(0.58f, 0.02f, 0.58f), Palette.Bed);
            string modelName = node.Gain > 1 && kit.HasModel("flower_rare") ? "flower_rare" : "flower";
            if (kit.HasModel(modelName))
            {
                for (int flower = 0; flower < flowerCount; flower++)
                {
                    Transform spot = new GameObject("flower").transform;
                    spot.SetParent(view.Body, false);
                    spot.localPosition = FlowerSpot(flower) + Vector3.up * 0.04f;
                    spot.localRotation = Quaternion.Euler(0, flower * 71, 0);
                    view.Flowers.Add(spot.gameObject);
                    kit.TryModel(modelName, spot, flower == 0 ? 0.17f : 0.13f, (int)(node.X + node.Y) + flower);
                }
                return;
            }

            for (int flower = 0; flower < flowerCount; flower++) BuildProceduralFlower(view, flower);
        }

        private void BuildProceduralFlower(NodeView view, int flower)
        {
            Vector3 spot = FlowerSpot(flower);
            float height = flower == 0 ? 0.16f : 0.11f;
            kit.NewMesh(view.Body, kit.Cylinder, spot + Vector3.up * height / 2, new Vector3(0.025f, height / 2, 0.025f), Palette.Stem);
            kit.NewMesh(view.Body, kit.Sphere, spot + Vector3.up * (height + 0.01f), Vector3.one * 0.06f, Palette.FlowerCenter);
            for (int petal = 0; petal < 5; petal++)
            {
                Quaternion turn = Quaternion.Euler(0, petal * 72 + flower * 17, 0);
                var renderer = kit.NewMesh(view.Body, kit.Sphere, spot + Vector3.up * height + turn * Vector3.forward * 0.05f,
                    new Vector3(0.05f, 0.018f, 0.08f), Color.white);
                renderer.transform.localRotation = turn;
                view.AddTeamPart(renderer, 1f);
            }
        }

        /// <summary>Position of a flower in the flower bed: the first in the center, the rest in a circle.</summary>
        private static Vector3 FlowerSpot(int flower)
        {
            return flower == 0 ? Vector3.zero : Quaternion.Euler(0, flower * 90 + 45, 0) * Vector3.forward * 0.16f;
        }

        private void DrawGuardRange(Node guard)
        {
            const int segments = 48;
            var ring = kit.NewLine(root, 0.02f, new Color(1, 1, 1, 0.5f), 2, true);
            ring.positionCount = segments + 1;
            for (int i = 0; i <= segments; i++)
            {
                float angle = i * 2 * Mathf.PI / segments;
                ring.SetPosition(i, Board.Ground(guard.X + Mathf.Cos(angle) * balance.guardRange, guard.Y + Mathf.Sin(angle) * balance.guardRange, 0.01f));
            }
        }

        /// <summary>An empty level object at the given point — an anchor for a figure.</summary>
        private Transform Place(Vector3 position)
        {
            var anchor = new GameObject("node").transform;
            anchor.SetParent(root, false);
            anchor.localPosition = position;
            return anchor;
        }
    }
}
