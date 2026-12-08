using System.Collections.Generic;
using SwarmWar.Core;
using UnityEngine;

namespace SwarmWar.Game
{
    /// <summary>
    /// The scene of the current level. Every frame it transfers the SwarmSim state onto objects: node colors and numbers,
    /// route lines, bees, guard shots and the drag line.
    /// </summary>
    internal class LevelView
    {
        // A guard doesn't shoot, it sends out a bee: it dashes to the target, knocks it down and returns to the tower.
        private const float SortieOutSeconds = 0.13f, SortieBackSeconds = 0.32f, SortieScale = 1.25f;

        private class Sortie
        {
            public UnitView Bee;
            public Vector3 Home, Target;
            public float StartTime;
            public bool Active;
        }

        private readonly List<Sortie> sorties = new List<Sortie>();
        private readonly HashSet<Shot> seenShots = new HashSet<Shot>();
        private const float FlinchSeconds = 0.16f;
        private const float SelectionRingSize = 0.95f;
        private const float CutTrailWidth = 0.11f, CutPuffScale = 0.45f;
        private const float PuffSeconds = 0.35f, PuffStartSize = 0.06f, PuffEndSize = 0.26f;

        /// <summary>Flash where a bee died: a small circle that expands and fades.</summary>
        private class Puff
        {
            public SpriteRenderer Sprite;
            public float StartTime;
            public Color Color;
            public float Scale;
        }

        private readonly List<Puff> puffs = new List<Puff>();
        private const float BeeLength = 0.2f;
        private const float WingFlapDegrees = 38f, WingFlapsPerSecond = 9f;

        /// <summary>The scene object of a single bee. Objects are not destroyed; they are hidden and reused.</summary>
        private class UnitView
        {
            public Transform Body;
            public List<TeamPart> TeamParts;
            public Color ShownColor = Color.clear;
            public readonly List<Wing> Wings = new List<Wing>();
        }

        /// <summary>A bee wing: a model part that swings around the edge attached to the body.</summary>
        private struct Wing
        {
            public Transform Part;
            public Vector3 RestPosition;
            public Vector3 Hinge;       // attachment point in the part's own coordinates
            public float Side;          // +1 or -1: which side of the body the wing is on
        }

        private const float RouteAlpha = 0.8f, RouteAlphaInRain = 0.25f;

        private readonly ViewKit kit;
        private readonly LevelBuilder builder;
        private readonly LineRenderer dragLine, cutLine;
        private readonly SpriteRenderer selectionRing;
        private readonly Transform blockedMark;

        private Transform root;
        private readonly List<NodeView> nodeViews = new List<NodeView>();
        private readonly List<UnitView> unitViews = new List<UnitView>();
        private readonly List<LineRenderer> routeLines = new List<LineRenderer>();

        public LevelView(ViewKit kit, LevelBuilder builder, Transform dragLineParent)
        {
            this.kit = kit;
            this.builder = builder;
            dragLine = kit.NewLine(dragLineParent, 0.09f, Color.white, 9, true);
            dragLine.enabled = false;

            selectionRing = kit.NewGroundSprite(dragLineParent, kit.Ring, Vector3.zero, 1f, Palette.Selection, 3);
            selectionRing.enabled = false;

            // Obstacle marker: shown where the line of an impossible route breaks off.
            blockedMark = new GameObject("blocked").transform;
            blockedMark.SetParent(dragLineParent, false);
            kit.NewSprite(blockedMark, kit.Circle, Vector3.zero, 0.24f, Color.white, 12);
            kit.NewSprite(blockedMark, kit.Circle, Vector3.zero, 0.2f, Palette.BlockedMark, 13);
            kit.NewSprite(blockedMark, kit.Cross, Vector3.zero, 0.15f, Color.white, 14);
            blockedMark.gameObject.SetActive(false);

            // Cut trail: wide at the cursor, tapering to nothing at the tail.
            cutLine = kit.NewLine(dragLineParent, CutTrailWidth, Palette.CutTrail, 11, true);
            cutLine.widthCurve = AnimationCurve.Linear(0, 0, 1, 1);
            cutLine.widthMultiplier = CutTrailWidth;   // the curve sets only the shape (0..1); the multiplier sets the thickness
            cutLine.numCapVertices = 3;
            cutLine.enabled = false;
        }

        /// <summary>Removes the previous level and builds the new one.</summary>
        public void Load(LevelData level, int levelIndex, SwarmSim simulation)
        {
            if (root != null) Object.Destroy(root.gameObject);
            nodeViews.Clear();
            unitViews.Clear();
            routeLines.Clear();
            sorties.Clear();
            seenShots.Clear();
            puffs.Clear();
            root = builder.Build(level, levelIndex, simulation, nodeViews);
        }

        /// <summary>Removes the level from the scene (an online room between battles).</summary>
        public void Clear()
        {
            if (root != null) Object.Destroy(root.gameObject);
            root = null;
            nodeViews.Clear();
            unitViews.Clear();
            routeLines.Clear();
            sorties.Clear();
            seenShots.Clear();
            puffs.Clear();
        }

        /// <param name="rainAmount">Rain strength 0..1: bees don't fly out in the rain, so the routes dim.</param>
        public void Sync(SwarmSim simulation, PlayerInput input, bool isPlaying, float rainAmount)
        {
            SyncNodesAndRoutes(simulation, Mathf.Lerp(RouteAlpha, RouteAlphaInRain, rainAmount));
            SyncUnits(simulation);
            SyncShots(simulation);
            SyncPuffs();
            SyncDragLine(simulation, input, isPlaying);
            SyncSelection(simulation, input, isPlaying);
            SyncCutting(input, isPlaying);
        }

        /// <summary>Index of the hive whose upgrade button the cursor points at (IMGUI coordinates), or -1.</summary>
        public int UpgradeButtonAt(Vector2 guiMouse)
        {
            Camera camera = Camera.main;
            var mouse = new Vector2(guiMouse.x, Screen.height - guiMouse.y);
            for (int i = 0; i < nodeViews.Count; i++)
            {
                Transform button = nodeViews[i].UpgradeButton;
                if (button == null || !button.gameObject.activeInHierarchy) continue;
                Vector2 center = camera.WorldToScreenPoint(button.position);
                Vector2 edge = camera.WorldToScreenPoint(button.position + camera.transform.right * Board.UpgradeButtonSize / 2);
                // The click area is slightly larger than the circle itself, so no precise aiming is needed.
                if (Vector2.Distance(mouse, center) <= Vector2.Distance(center, edge) * 1.15f) return i;
            }
            return -1;
        }

        /// <summary>A ring on the ground around the selected hive; pulses slowly.</summary>
        private void SyncSelection(SwarmSim simulation, PlayerInput input, bool isPlaying)
        {
            selectionRing.enabled = input.Selected >= 0 && isPlaying;
            if (!selectionRing.enabled) return;

            Node node = simulation.Nodes[input.Selected];
            float pulse = 1 + 0.06f * Mathf.Sin(Time.unscaledTime * 5f);
            selectionRing.transform.position = Board.Ground(node.X, node.Y, 0.016f);
            selectionRing.transform.localScale = Vector3.one * SelectionRingSize * pulse;
        }

        /// <summary>The trail behind the cursor while cutting, and flashes where a route has been cut.</summary>
        private void SyncCutting(PlayerInput input, bool isPlaying)
        {
            while (input.CutMarks.Count > 0)
            {
                Vector2 mark = input.CutMarks.Dequeue();
                ShowPuff(Board.Ground(mark.x, mark.y, 0.05f), Palette.CutTrail, 0, CutPuffScale);
            }

            cutLine.enabled = isPlaying && input.CutTrail.Count >= 2;
            if (!cutLine.enabled) return;

            cutLine.positionCount = input.CutTrail.Count;
            for (int i = 0; i < input.CutTrail.Count; i++)
            {
                Vector2 point = input.CutTrail[i].Point;
                cutLine.SetPosition(i, Board.Ground(point.x, point.y, 0.03f));
            }
            // The tail fades: the oldest point disappears first.
            Color tail = Palette.CutTrail;
            tail.a = 0;
            cutLine.startColor = tail;
            cutLine.endColor = Palette.CutTrail;
        }

        private void SyncNodesAndRoutes(SwarmSim simulation, float routeAlpha)
        {
            WeatherData weather = simulation.CurrentWeather();
            bool isWindy = weather != null && weather.type == "wind";
            int usedRouteLines = 0;
            for (int i = 0; i < simulation.Nodes.Count; i++)
            {
                Node node = simulation.Nodes[i];
                NodeView view = nodeViews[i];
                if (node.IsFlower)
                {
                    SyncFlowerView(node, view);
                    continue;
                }
                SyncNestView(simulation, node, view);
                foreach (var link in node.Links)
                {
                    if (usedRouteLines == routeLines.Count) routeLines.Add(kit.NewLine(root, 0.1f, Color.white, 2, true));
                    LineRenderer line = routeLines[usedRouteLines++];
                    Color color = Palette.OwnerUnit[node.Owner];
                    color.a = routeAlpha;
                    Node routeTarget = simulation.Nodes[link.Target];
                    if (isWindy)
                    {
                        // Downwind the route is brighter, upwind it is paler: it shows where the bees have it easier.
                        Vector2 direction = (Board.Position(routeTarget) - Board.Position(node)).normalized;
                        float along = Vector2.Dot(direction, new Vector2(weather.windX, weather.windY));
                        color.a = Mathf.Clamp01(routeAlpha * Mathf.Lerp(0.4f, 1.25f, (along + 1) / 2));
                    }
                    line.enabled = true;
                    line.startColor = line.endColor = color;
                    // Opposing routes are split in half: each colors its own half of the path.
                    int nodeIndex = i;
                    bool isOpposed = routeTarget.Links.Exists(back => back.Target == nodeIndex);
                    Vector3 from = Board.Ground(node.X, node.Y, 0.012f), to = Board.Ground(routeTarget.X, routeTarget.Y, 0.012f);
                    line.SetPosition(0, from);
                    line.SetPosition(1, isOpposed ? (from + to) / 2 : to);
                }
            }
            for (int i = usedRouteLines; i < routeLines.Count; i++) routeLines[i].enabled = false;
        }

        private void SyncFlowerView(Node flower, NodeView view)
        {
            bool depleted = flower.Stock <= 0;
            if (view.ShownOwner < 0 || depleted != view.ShownDepleted)
            {
                Color petalColor = depleted ? Palette.DepletedPetal : flower.Gain > 1 ? Palette.RarePetal : Color.white;
                foreach (var part in view.TeamParts) kit.Paint(part, petalColor);
                foreach (var flowerModel in view.Flowers) flowerModel.SetActive(!depleted);
                view.Bed.sharedMaterial = kit.Lit(depleted ? Palette.DepletedBed : Palette.Bed);
                view.ShownDepleted = depleted;
                view.ShownOwner = 0;
            }
            if (depleted) view.Label.text = Loc.T("flower.depleted");
            else if (float.IsInfinity(flower.Stock)) view.Label.text = Loc.T("flower.gain", flower.Gain);
            else view.Label.text = Loc.T("flower.gainLeft", flower.Gain, Mathf.CeilToInt(flower.Stock));
        }

        /// <summary>A hive or a guard nest.</summary>
        private void SyncNestView(SwarmSim simulation, Node node, NodeView view)
        {
            if (node.Owner != view.ShownOwner)
            {
                foreach (var part in view.TeamParts) kit.Paint(part, Palette.OwnerFill[node.Owner]);
                view.ShownOwner = node.Owner;
            }

            view.Billboard.localPosition = Vector3.up * (FitBodyToLevel(node, view) + 0.12f);

            // On a hit the figure briefly squats and widens.
            float flinch = Mathf.Clamp01(1 - (Time.time - view.HitTime) / FlinchSeconds);
            view.Body.localScale = Vector3.Scale(view.Body.localScale, new Vector3(1 + 0.07f * flinch, 1 - 0.09f * flinch, 1 + 0.07f * flinch));

            string count = Mathf.Max(0, Mathf.FloorToInt(node.Count)).ToString();
            view.CountText.text = count;
            view.CountShadow.text = count;
            view.ClumpGlow.enabled = simulation.IsClumped(node);
            for (int pip = 0; pip < view.LevelPips.Length; pip++) view.LevelPips[pip].enabled = node.IsHive && pip < node.Level;
            bool canUpgrade = node.IsHive
                && node.Owner == SwarmSim.Player
                && node.Level < SwarmSim.MaxHiveLevel
                && simulation.Honey[SwarmSim.Player] >= simulation.UpgradeCost(node);
            if (view.UpgradeButton.gameObject.activeSelf != canUpgrade) view.UpgradeButton.gameObject.SetActive(canUpgrade);
            // The button "breathes" so it gets noticed.
            if (canUpgrade) view.UpgradeButton.localScale = Vector3.one * (1 + 0.07f * Mathf.Sin(Time.unscaledTime * 4f));
        }

        /// <summary>Shows the hive according to its level and returns the figure's height.</summary>
        private static float FitBodyToLevel(Node node, NodeView view)
        {
            view.Body.localScale = Vector3.one;
            if (node.IsGuard) return view.ModelHeight > 0 ? view.ModelHeight : Board.GuardHeight;

            if (view.LevelModels != null)
            {
                // A separate model per level: only the current one is visible.
                int shown = Mathf.Clamp(node.Level, 1, view.LevelModels.Length) - 1;
                for (int i = 0; i < view.LevelModels.Length; i++) view.LevelModels[i].SetActive(i == shown);
                return view.LevelHeights[shown];
            }

            // One figure for all levels: it just gets bigger.
            float scale = (50 + node.Level * 9) / 68f;
            view.Body.localScale = Vector3.one * scale;
            return Board.HiveHeight * scale;
        }

        private void SyncUnits(SwarmSim simulation)
        {
            for (int i = 0; i < simulation.Units.Count; i++)
            {
                if (i == unitViews.Count) unitViews.Add(BuildUnitView());
                Unit unit = simulation.Units[i];
                UnitView view = unitViews[i];
                if (!view.Body.gameObject.activeSelf) view.Body.gameObject.SetActive(true);

                float bob = Mathf.Sin(Time.time * 14f + i * 1.7f) * 0.02f;
                view.Body.position = Board.Ground(unit.X, unit.Y, Board.BeeFlightHeight + bob);

                // The bee faces the direction it is flying.
                Node target = simulation.Nodes[unit.Target];
                Vector3 direction = Board.Ground(target.X, target.Y) - Board.Ground(unit.X, unit.Y);
                if (direction.sqrMagnitude > 0.0001f) view.Body.rotation = Quaternion.LookRotation(direction);

                FlapWings(view, i);

                // Recolor only when the color has changed: there are many bees and even more frames.
                Color color = unit.Carry > 0 ? Palette.HoneyCarrier : Palette.OwnerUnit[unit.Owner];
                if (color != view.ShownColor)
                {
                    foreach (var part in view.TeamParts) kit.Paint(part, color);
                    view.ShownColor = color;
                }
            }
            for (int i = simulation.Units.Count; i < unitViews.Count; i++)
                if (unitViews[i].Body.gameObject.activeSelf) unitViews[i].Body.gameObject.SetActive(false);
        }

        /// <summary>Wings swing up and down around the attachment point; each bee has its own offset so they don't flap in sync.</summary>
        private static void FlapWings(UnitView view, int unitIndex)
        {
            if (view.Wings.Count == 0) return;
            float swing = Mathf.Sin(Time.time * WingFlapsPerSecond * 2 * Mathf.PI + unitIndex * 2.4f) * WingFlapDegrees;
            foreach (var wing in view.Wings)
            {
                Quaternion turn = Quaternion.AngleAxis(swing * wing.Side, Vector3.forward);
                wing.Part.localRotation = turn;
                wing.Part.localPosition = wing.RestPosition + wing.Hinge - turn * wing.Hinge;
            }
        }

        /// <summary>Model parts with "wing" in the name become wings. The attachment is the edge of the part closest to the body.</summary>
        private static void FindWings(GameObject model, UnitView view)
        {
            foreach (var filter in model.GetComponentsInChildren<MeshFilter>())
            {
                if (filter.name.IndexOf("wing", System.StringComparison.OrdinalIgnoreCase) < 0 || filter.sharedMesh == null) continue;
                Bounds bounds = filter.sharedMesh.bounds;
                float side = bounds.center.x >= 0 ? 1f : -1f;
                view.Wings.Add(new Wing
                {
                    Part = filter.transform,
                    RestPosition = filter.transform.localPosition,
                    Hinge = new Vector3(bounds.center.x - side * bounds.extents.x, bounds.min.y, bounds.center.z),
                    Side = side
                });
            }
        }

        /// <summary>Bee: the model from Models/bee, or a small sphere if it is missing.</summary>
        private UnitView BuildUnitView()
        {
            var view = new UnitView { Body = new GameObject("bee").transform };
            view.Body.SetParent(root, false);

            GameObject model = kit.TryModel("bee", view.Body, BeeLength);
            if (model != null)
            {
                view.TeamParts = ViewKit.TeamParts(model);
                FindWings(model, view);
                // The model stands on the ground of its anchor; lower it so the anchor is at the center of the body.
                model.transform.localPosition -= Vector3.up * ViewKit.HeightOf(model, view.Body) / 2;
                foreach (var renderer in model.GetComponentsInChildren<Renderer>())
                {
                    renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                    renderer.receiveShadows = false;
                }
            }
            else
            {
                Renderer sphere = kit.NewMesh(view.Body, kit.Sphere, Vector3.zero, new Vector3(0.075f, 0.06f, 0.075f), Color.white, false);
                sphere.receiveShadows = false;
                view.TeamParts = new List<TeamPart> { new TeamPart { Renderer = sphere, Shade = 1f } };
            }
            return view;
        }

        /// <summary>Called by the simulation when a bee dies in flight.</summary>
        public void ShowDeathPuff(Unit bee, bool byGuard)
        {
            // For a bee downed by a guard, the flash catches up when the bee from the tower reaches it.
            ShowPuff(Board.Ground(bee.X, bee.Y, Board.BeeFlightHeight), Palette.DeathPuff, byGuard ? SortieOutSeconds : 0);
        }

        private void ShowPuff(Vector3 position, Color color, float delay, float scale = 1f)
        {
            Puff puff = puffs.Find(candidate => !candidate.Sprite.enabled);
            if (puff == null)
            {
                puff = new Puff { Sprite = kit.NewSprite(root, kit.Circle, Vector3.zero, PuffStartSize, Palette.DeathPuff, 12) };
                puff.Sprite.transform.rotation = Camera.main.transform.rotation;
                puffs.Add(puff);
            }
            puff.Sprite.enabled = true;
            puff.Sprite.transform.position = position;
            puff.Color = color;
            puff.Scale = scale;
            puff.StartTime = Time.time + delay;
            puff.Sprite.color = Color.clear;
        }

        /// <summary>Called by the simulation when an enemy bee hits a node.</summary>
        public void ShowHit(int nodeIndex)
        {
            nodeViews[nodeIndex].HitTime = Time.time;
        }

        private void SyncPuffs()
        {
            foreach (var puff in puffs)
            {
                if (!puff.Sprite.enabled) continue;
                float progress = (Time.time - puff.StartTime) / PuffSeconds;
                if (progress < 0) continue;
                if (progress >= 1)
                {
                    puff.Sprite.enabled = false;
                    continue;
                }
                puff.Sprite.transform.localScale = Vector3.one * Mathf.Lerp(PuffStartSize, PuffEndSize, progress) * puff.Scale;
                Color color = puff.Color;
                color.a = 1 - progress;
                puff.Sprite.color = color;
            }
        }

        /// <summary>For each new guard shot a bee flies out of its tower, reaches the target and returns.</summary>
        private void SyncShots(SwarmSim simulation)
        {
            foreach (var shot in simulation.Shots)
            {
                if (!seenShots.Add(shot)) continue;

                Sortie sortie = sorties.Find(candidate => !candidate.Active);
                if (sortie == null)
                {
                    sortie = new Sortie { Bee = BuildUnitView() };
                    sortie.Bee.Body.localScale = Vector3.one * SortieScale;
                    sorties.Add(sortie);
                }
                sortie.Active = true;
                sortie.StartTime = Time.time;
                sortie.Home = Board.Ground(shot.FromX, shot.FromY, Board.GuardHeight - 0.2f);
                sortie.Target = Board.Ground(shot.ToX, shot.ToY, Board.BeeFlightHeight);
                sortie.Bee.Body.gameObject.SetActive(true);
                foreach (var part in sortie.Bee.TeamParts) kit.Paint(part, Palette.OwnerUnit[shot.Owner]);
            }
            // Shots are short-lived in the simulation; forget the ones that are already gone.
            seenShots.RemoveWhere(shot => !simulation.Shots.Contains(shot));

            for (int i = 0; i < sorties.Count; i++)
            {
                Sortie sortie = sorties[i];
                if (!sortie.Active) continue;

                float elapsed = Time.time - sortie.StartTime;
                if (elapsed >= SortieOutSeconds + SortieBackSeconds)
                {
                    sortie.Active = false;
                    sortie.Bee.Body.gameObject.SetActive(false);
                    continue;
                }

                bool isReturning = elapsed > SortieOutSeconds;
                float progress = isReturning ? 1 - (elapsed - SortieOutSeconds) / SortieBackSeconds : elapsed / SortieOutSeconds;
                sortie.Bee.Body.position = Vector3.Lerp(sortie.Home, sortie.Target, progress);
                Vector3 heading = isReturning ? sortie.Home - sortie.Target : sortie.Target - sortie.Home;
                heading.y = 0;
                if (heading.sqrMagnitude > 0.0001f) sortie.Bee.Body.rotation = Quaternion.LookRotation(heading);
                FlapWings(sortie.Bee, i);
            }
        }

        /// <summary>
        /// The line from the hive to the cursor: bright while a route is being dragged, pale when the hive is merely selected.
        /// If the path to the target is blocked, the line breaks off at the obstacle, where a dark marker with a cross is placed.
        /// The color deliberately doesn't change here: red in the game means hornets.
        /// </summary>
        private void SyncDragLine(SwarmSim simulation, PlayerInput input, bool isPlaying)
        {
            int sourceIndex = input.LineSource;
            dragLine.enabled = sourceIndex >= 0 && isPlaying;
            bool isBlocked = false;
            if (dragLine.enabled)
            {
                Node source = simulation.Nodes[sourceIndex];
                int hoveredNode = input.HoveredNode();
                bool aimsAtNode = hoveredNode >= 0 && hoveredNode != sourceIndex;
                Vector2 start = Board.Position(source);
                Vector2 end = aimsAtNode ? Board.Position(simulation.Nodes[hoveredNode]) : input.MouseOnGround;
                if (aimsAtNode && !simulation.IsReachable(source, simulation.Nodes[hoveredNode]))
                {
                    isBlocked = true;
                    end = Vector2.Lerp(start, end, ObstacleAlong(simulation, source, simulation.Nodes[hoveredNode]));
                    blockedMark.position = Board.Ground(end.x, end.y, 0.2f);
                    blockedMark.rotation = Camera.main.transform.rotation;
                }

                Color color = Color.white;
                color.a = input.IsDragging || aimsAtNode ? 1f : 0.45f;
                dragLine.startColor = dragLine.endColor = color;
                dragLine.SetPosition(0, Board.Ground(start.x, start.y, 0.02f));
                dragLine.SetPosition(1, Board.Ground(end.x, end.y, 0.02f));
            }
            if (blockedMark.gameObject.activeSelf != isBlocked) blockedMark.gameObject.SetActive(isBlocked);
        }

        /// <summary>Where the first obstacle stands on the path from <paramref name="from"/> to <paramref name="to"/>: a fraction of the path 0..1.</summary>
        private static float ObstacleAlong(SwarmSim simulation, Node from, Node to)
        {
            Vector2 start = Board.Position(from), path = Board.Position(to) - start;
            float nearest = 1f;
            foreach (var rock in simulation.Level.rocks)
            {
                // Intersection of the path with a rock segment.
                Vector2 rockStart = new Vector2(rock.x1, rock.y1), rockPath = new Vector2(rock.x2, rock.y2) - rockStart;
                float cross = path.x * rockPath.y - path.y * rockPath.x;
                if (Mathf.Abs(cross) < 0.0001f) continue;
                Vector2 offset = rockStart - start;
                float alongPath = (offset.x * rockPath.y - offset.y * rockPath.x) / cross;
                float alongRock = (offset.x * path.y - offset.y * path.x) / cross;
                if (alongPath >= 0 && alongPath <= 1 && alongRock >= 0 && alongRock <= 1) nearest = Mathf.Min(nearest, alongPath);
            }
            foreach (var node in simulation.Nodes)
            {
                if (node == from || node == to || node.IsDepletedFlower) continue;
                Vector2 position = Board.Position(node);
                if (Board.DistanceToSegment(position, start, start + path) >= simulation.Balance.nodeBlockRadius) continue;
                nearest = Mathf.Min(nearest, Mathf.Clamp01(Vector2.Dot(position - start, path) / path.sqrMagnitude));
            }
            return nearest;
        }
    }
}
