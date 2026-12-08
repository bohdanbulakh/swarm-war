using System;
using System.Collections.Generic;
using SwarmWar.Core;
using UnityEngine;

namespace SwarmWar.Game
{
    /// <summary>
    /// Controls during a battle. Left mouse button:
    /// clicking your own hive selects it (clicking it again deselects), clicking another node lays a route there;
    /// the same can be done by dragging from the hive to the target — if released off a node, the hive stays selected;
    /// the arrow button above a hive upgrades it; clicking a route line or moving across it with the button held
    /// ("cutting") cancels the route.
    /// Events come from IMGUI, so this works with any Unity input system.
    /// </summary>
    internal class PlayerInput
    {
        private const float NodeClickRadius = 36f;
        private const float RouteClickDistance = 9f;
        private const float CutStartDistance = 6f;      // a shorter move counts as a click, not a cut
        public const float CutTrailSeconds = 0.22f;     // how long the cut trail lives

        /// <summary>A point of the cut trail: where the cursor was on the ground and when.</summary>
        public struct TrailPoint
        {
            public Vector2 Point;
            public float Time;
        }

        private readonly GameView game;
        private readonly CameraRig camera;
        private Vector2 mouseAtHive;    // cursor in layout coordinates at hive height

        // A left-button press that is still in progress.
        private bool isPressed, hasMoved, isCutting;
        private int pressedHive = -1;
        private Vector2 pressStart, lastCutPoint;

        /// <summary>The player's selected hive that a route will be laid from, or -1.</summary>
        public int Selected { get; private set; } = -1;
        /// <summary>The player is dragging a route from a hive.</summary>
        public bool IsDragging => pressedHive >= 0 && hasMoved;
        /// <summary>The hive to draw a line from to the cursor (dragging or just selected), or -1.</summary>
        public int LineSource => IsDragging ? pressedHive : Selected;
        /// <summary>Cursor in layout coordinates on the ground.</summary>
        public Vector2 MouseOnGround { get; private set; }
        /// <summary>The fresh cut trail, from the oldest point to the newest.</summary>
        public readonly List<TrailPoint> CutTrail = new List<TrailPoint>();
        /// <summary>Places where a route has just been cut; the view takes them and shows a flash.</summary>
        public readonly Queue<Vector2> CutMarks = new Queue<Vector2>();
        /// <summary>Returns the index of the hive whose upgrade button the cursor is over (IMGUI coordinates), or -1.</summary>
        public Func<Vector2, int> UpgradeButtonAt;

        public PlayerInput(GameView game, CameraRig camera)
        {
            this.game = game;
            this.camera = camera;
        }

        /// <summary>Forgets the selection and the unfinished press (new level, pause).</summary>
        public void CancelDrag()
        {
            Selected = pressedHive = -1;
            isPressed = hasMoved = isCutting = false;
            CutTrail.Clear();
            CutMarks.Clear();
        }

        /// <summary>Index of the node under the cursor, or -1.</summary>
        public int HoveredNode()
        {
            return NodeAt(mouseAtHive);
        }

        public void Handle(Event guiEvent, Vector2 screenMouse)
        {
            MouseOnGround = camera.ScreenToLayout(screenMouse, 0);
            mouseAtHive = camera.ScreenToLayout(screenMouse, Board.PickHeight);

            // The hive may have been captured while it was selected.
            if (Selected >= 0 && !IsPlayerHive(Nodes[Selected])) Selected = -1;
            if (pressedHive >= 0 && !IsPlayerHive(Nodes[pressedHive])) pressedHive = -1;
            CutTrail.RemoveAll(point => Time.unscaledTime - point.Time > CutTrailSeconds);

            if (guiEvent.type == EventType.KeyDown)
            {
                if (guiEvent.keyCode == KeyCode.F) game.ToggleSpeed();
                else if (IsPauseKey(guiEvent) && !game.IsOnline) game.State = UiState.Pause;
                return;
            }

            if (isPressed) TrackPress();

            bool isLeftButton = guiEvent.button == 0, isRightButton = guiEvent.button == 1;
            if (guiEvent.type == EventType.MouseDown && isRightButton)
            {
                int clickedNode = HoveredNode();
                if (clickedNode >= 0 && IsPlayerHive(Nodes[clickedNode])) game.ClearRoutes(clickedNode);
                else Selected = -1;
                guiEvent.Use();
            }
            else if (guiEvent.type == EventType.MouseDown && isLeftButton)
            {
                BeginPress(screenMouse);
                guiEvent.Use();
            }
            else if (guiEvent.rawType == EventType.MouseUp && isLeftButton && isPressed)
            {
                EndPress();
                guiEvent.Use();
            }
        }

        public static bool IsPauseKey(Event guiEvent)
        {
            return guiEvent.type == EventType.KeyDown && (guiEvent.keyCode == KeyCode.P || guiEvent.keyCode == KeyCode.Escape);
        }

        // ---------- presses ----------
        private void BeginPress(Vector2 screenMouse)
        {
            hasMoved = isCutting = false;
            pressedHive = -1;
            pressStart = MouseOnGround;

            int upgradedHive = UpgradeButtonAt != null ? UpgradeButtonAt(screenMouse) : -1;
            if (upgradedHive >= 0)
            {
                Report(game.Upgrade(upgradedHive), upgradedHive);
                return;
            }

            int node = HoveredNode();
            if (node >= 0 && IsPlayerHive(Nodes[node]))
            {
                // Whether this is a click or the start of a drag becomes clear when the button is released.
                pressedHive = node;
                isPressed = true;
            }
            else if (node >= 0)
            {
                if (Selected >= 0) Connect(Selected, node);
            }
            else
            {
                isCutting = isPressed = true;
                lastCutPoint = MouseOnGround;
            }
        }

        /// <summary>The button is held: watch whether a drag from a hive or a cut has started.</summary>
        private void TrackPress()
        {
            if (pressedHive >= 0)
            {
                if (!hasMoved && HoveredNode() != pressedHive)
                {
                    hasMoved = true;
                    Selected = pressedHive;   // dragging has started — the hive selects itself
                }
                return;
            }
            if (!isCutting) return;

            if (!hasMoved && Vector2.Distance(MouseOnGround, pressStart) > CutStartDistance)
            {
                hasMoved = true;
                CutTrail.Add(new TrailPoint { Point = pressStart, Time = Time.unscaledTime });
            }
            if (!hasMoved || Vector2.Distance(MouseOnGround, lastCutPoint) < 1f) return;

            CutRoutes(lastCutPoint, MouseOnGround);
            lastCutPoint = MouseOnGround;
            CutTrail.Add(new TrailPoint { Point = MouseOnGround, Time = Time.unscaledTime });
        }

        private void EndPress()
        {
            isPressed = false;
            if (isCutting)
            {
                isCutting = false;
                if (!hasMoved) RemoveClickedRoute();
                return;
            }

            int source = pressedHive;
            pressedHive = -1;
            if (source < 0) return;

            if (hasMoved)
            {
                // Dragged from a hive: released on another node — a route; elsewhere — the hive stays selected.
                int target = HoveredNode();
                if (target >= 0 && target != source) Connect(source, target);
                return;
            }

            // A plain click on your own hive.
            if (Selected == source) Selected = -1;
            else if (Selected >= 0) Connect(Selected, source);
            else Selected = source;
        }

        /// <summary>
        /// Lays a route. If the route already exists, nothing changes: it is cancelled by clicking its line
        /// or cutting it, not by laying it again. The selection is cleared after a successful action, and also when the hive
        /// already has the maximum number of routes: nothing more can be laid from it until an old one is cancelled.
        /// </summary>
        private void Connect(int source, int target)
        {
            if (Nodes[source].Links.Exists(link => link.Target == target)) return;

            ActionResult result = game.ToggleRoute(source, target);
            if (result == ActionResult.Ok || result == ActionResult.MaxRoutesReached) Selected = -1;
            Report(result, source);
        }

        private void Report(ActionResult result, int hive)
        {
            switch (result)
            {
                case ActionResult.Blocked: game.Messages.Show(Loc.T("msg.blocked"), 2); break;
                case ActionResult.FlowerDepleted: game.Messages.Show(Loc.T("msg.flowerFaded"), 2); break;
                case ActionResult.MaxLevel: game.Messages.Show(Loc.T("msg.maxLevel"), 2); break;
                case ActionResult.MaxRoutesReached: game.Messages.Show(Loc.T("msg.maxRoutes"), 2); break;
                case ActionResult.NotEnoughHoney: game.Messages.Show(Loc.T("msg.needHoney", game.Simulation.UpgradeCost(Nodes[hive])), 2); break;
            }
        }

        // ---------- nodes and routes ----------
        private List<Node> Nodes => game.Simulation.Nodes;

        private int NodeAt(Vector2 layoutPoint)
        {
            for (int i = 0; i < Nodes.Count; i++)
                if (Vector2.Distance(layoutPoint, Board.Position(Nodes[i])) < NodeClickRadius) return i;
            return -1;
        }

        private static bool IsPlayerHive(Node node)
        {
            return node.Owner == SwarmSim.Player && node.IsHive;
        }

        private void RemoveClickedRoute()
        {
            for (int source = 0; source < Nodes.Count; source++)
            {
                Node node = Nodes[source];
                if (node.Owner != SwarmSim.Player) continue;
                Link route = node.Links.Find(link =>
                    Board.DistanceToSegment(MouseOnGround, Board.Position(node), Board.Position(Nodes[link.Target])) < RouteClickDistance);
                if (route != null)
                {
                    game.RemoveRoute(source, route.Target);
                    return;
                }
            }
        }

        /// <summary>Cancels the player's routes crossed by the cursor moving from <paramref name="from"/> to <paramref name="to"/>.</summary>
        private void CutRoutes(Vector2 from, Vector2 to)
        {
            for (int source = 0; source < Nodes.Count; source++)
            {
                Node node = Nodes[source];
                if (node.Owner != SwarmSim.Player) continue;
                foreach (Link route in node.Links.ToArray())
                {
                    if (!TryIntersect(from, to, Board.Position(node), Board.Position(Nodes[route.Target]), out Vector2 crossing)) continue;
                    CutMarks.Enqueue(crossing);
                    game.RemoveRoute(source, route.Target);
                }
            }
        }

        /// <summary>Intersection point of two segments, if they intersect.</summary>
        private static bool TryIntersect(Vector2 a, Vector2 b, Vector2 c, Vector2 d, out Vector2 crossing)
        {
            crossing = default;
            Vector2 first = b - a, second = d - c;
            float cross = first.x * second.y - first.y * second.x;
            if (Mathf.Abs(cross) < 0.0001f) return false;

            Vector2 offset = c - a;
            float alongFirst = (offset.x * second.y - offset.y * second.x) / cross;
            float alongSecond = (offset.x * first.y - offset.y * first.x) / cross;
            if (alongFirst < 0 || alongFirst > 1 || alongSecond < 0 || alongSecond > 1) return false;

            crossing = a + first * alongFirst;
            return true;
        }
    }
}
