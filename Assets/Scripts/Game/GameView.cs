using System;
using SwarmWar.Core;
using UnityEngine;

namespace SwarmWar.Game
{
    // Online: an online game with no battle on yet; the site shows the room over it
    internal enum UiState { Menu, Help, Brief, Play, Pause, Result, Online }

    /// <summary>
    /// The main game component: holds the state (which screen, which level, the simulation) and ties the parts together every frame —
    /// SwarmSim computes the logic, LevelView draws it, PlayerInput handles controls, GameUi shows the menus and the HUD.
    /// All scene objects are created from code, so the game runs in any empty scene.
    /// </summary>
    public class GameView : MonoBehaviour
    {
        private const float MaxFrameTime = 0.05f;   // so the simulation does not "jump" after a hitch

        private Balance balance;
        private CameraRig cameraRig;
        private LevelView levelView;
        private WeatherView weatherView;
        private string announcedWeather;    // the weather type the player has already been told about
        private PlayerInput input;
        private GameUi ui;

        internal UiState State = UiState.Menu;
        internal LevelData[] Levels { get; private set; }
        internal SwarmSim Simulation { get; private set; }
        internal int LevelIndex { get; private set; }
        /// <summary>An online battle against another player (the site passes the server's state in); see <see cref="WebBridge"/>.</summary>
        internal bool IsOnline { get; private set; }
        internal string OnlineMapId { get; private set; }
        /// <summary>The player can act now: in a battle that is running (an online one waits for the countdown and stops at the result).</summary>
        internal bool CanAct => State == UiState.Play && (!IsOnline || isBattleRunning);
        private bool isBattleRunning;
        internal int BriefLevelIndex { get; private set; }
        internal int GameSpeed { get; private set; } = 1;
        internal readonly MessageLog Messages = new MessageLog();

        private void Awake()
        {
            LoadData();
            var kit = new ViewKit();
            cameraRig = new CameraRig();
            levelView = new LevelView(kit, new LevelBuilder(kit, balance, cameraRig), transform);
            weatherView = new WeatherView(kit, cameraRig, transform);
            input = new PlayerInput(this, cameraRig) { UpgradeButtonAt = levelView.UpgradeButtonAt };
            ui = new GameUi(this);

            if (WebBridge.Language == "uk") Loc.Use(Language.Ukrainian);
            else if (WebBridge.Language == "en") Loc.Use(Language.English);
            IsOnline = WebBridge.IsOnline;
            if (IsOnline) State = UiState.Online;
        }

        private void Start()
        {
            // The site waits for this before it lets the player press "Start" in a room
            WebBridge.Post("loaded");
        }

        private void LoadData()
        {
            var levelFiles = Resources.LoadAll<TextAsset>("Levels");
            Array.Sort(levelFiles, (a, b) => string.CompareOrdinal(a.name, b.name));
            Levels = Array.ConvertAll(levelFiles, file => JsonUtility.FromJson<LevelData>(file.text));

            var balanceFile = Resources.Load<TextAsset>("balance");
            balance = balanceFile != null ? JsonUtility.FromJson<Balance>(balanceFile.text) : new Balance();
        }

        // ---------- screen transitions ----------
        internal void OpenBrief(int index)
        {
            BriefLevelIndex = index;
            State = UiState.Brief;
        }

        internal void StartLevel(int index)
        {
            LevelIndex = index;
            GameSpeed = 1;
            input.CancelDrag();
            Messages.Clear();
            announcedWeather = null;

            LevelData level = Levels[index];
            Show(new SwarmSim(level, balance, Environment.TickCount));
            Messages.Show(Loc.Pick(level.hint, level.hintEn), 12);
        }

        private void Show(SwarmSim simulation)
        {
            Simulation = simulation;
            Simulation.EventHappened += OnSimEvent;
            Simulation.BeeKilled += levelView.ShowDeathPuff;
            Simulation.NodeHit += levelView.ShowHit;
            cameraRig.Focus(simulation.Level);
            levelView.Load(simulation.Level, LevelIndex, Simulation);
            State = UiState.Play;
        }

        // ---------- the player's actions: applied here at once and, online, sent to the server, which has the last word ----------
        internal ActionResult ToggleRoute(int source, int target)
        {
            ActionResult result = Simulation.ToggleRoute(source, target);
            if (IsOnline && (result == ActionResult.Ok || result == ActionResult.Removed)) WebBridge.PostAction("route", source, target);
            return result;
        }

        internal void RemoveRoute(int source, int target)
        {
            Simulation.Nodes[source].Links.RemoveAll(link => link.Target == target);
            if (IsOnline) WebBridge.PostAction("route", source, target);
        }

        internal void ClearRoutes(int source)
        {
            Simulation.Nodes[source].Links.Clear();
            if (IsOnline) WebBridge.PostAction("clear", source);
        }

        internal ActionResult Upgrade(int hive)
        {
            ActionResult result = Simulation.Upgrade(hive);
            if (IsOnline && result == ActionResult.Ok) WebBridge.PostAction("upgrade", hive);
            return result;
        }

        internal void Surrender()
        {
            if (CanAct && IsOnline) WebBridge.Post("surrender");
        }

        /// <summary>Back to the site's home page (the game is embedded in it).</summary>
        internal void ExitToSite()
        {
            WebBridge.Post("exit");
        }

        // ---------- online battle ----------
        /// <summary>Called by the page (SendMessage from Assets/WebGLTemplates/SwarmWar/index.html) with a BridgeMessage in JSON.</summary>
        public void OnBridgeMessage(string json)
        {
            if (!IsOnline) return;
            BridgeMessage message = JsonUtility.FromJson<BridgeMessage>(json);
            switch (message.type)
            {
                case "prepare":
                    // The countdown has begun: the map is shown, but nothing moves yet.
                    PrepareOnline(message);
                    break;
                case "start":
                    if (Simulation == null || OnlineMapId != message.map.id) PrepareOnline(message);
                    Simulation.Apply(message.snapshot);
                    isBattleRunning = true;
                    break;
                case "snapshot":
                    if (isBattleRunning) Simulation.Apply(message.snapshot);
                    break;
                case "end":
                    if (Simulation == null) break;
                    if (message.snapshot != null) Simulation.Apply(message.snapshot);
                    Simulation.Finish(message.winner == message.you);
                    isBattleRunning = false;
                    input.CancelDrag();
                    break;
                case "reset":
                    isBattleRunning = false;
                    Simulation = null;
                    levelView.Clear();
                    State = UiState.Online;
                    break;
            }
        }

        private void PrepareOnline(BridgeMessage message)
        {
            isBattleRunning = false;
            input.CancelDrag();
            Messages.Clear();
            announcedWeather = null;
            OnlineMapId = message.map.id;
            // Decorations are scattered by the level index; each map gets its own
            LevelIndex = 100 + (message.map.id ?? "").Length;
            Show(SwarmSim.Remote(message.map.level, balance, message.you));
        }

        internal void ToggleSpeed()
        {
            if (IsOnline) return;
            GameSpeed = GameSpeed == 1 ? 2 : 1;
        }

        private void FinishLevel()
        {
            if (Simulation.IsWon) Progress.SaveStars(LevelIndex, Simulation.Stars);
            State = UiState.Result;
            input.CancelDrag();
        }

        // ---------- loop ----------
        private void Update()
        {
            cameraRig.HudShare = ui.HudShare;
            cameraRig.BottomShare = ui.BottomShare;
            // The window changed shape (a phone turned, a window resized) and the camera turned with it: the level is
            // rebuilt for the new angle, as trees, hive entrances and labels are placed to suit the camera
            if (cameraRig.Fit() && Simulation != null) levelView.Load(Simulation.Level, LevelIndex, Simulation);
            Messages.Tick(Time.deltaTime);
            if (Simulation == null) return;

            if (State == UiState.Play && (!IsOnline || isBattleRunning))
            {
                float deltaTime = Mathf.Min(Time.deltaTime, MaxFrameTime);
                for (int step = 0; step < GameSpeed; step++) Simulation.Update(deltaTime);
                AnnounceWeatherChange();
                // Online, the server ends the battle and the site shows the result
                if (Simulation.IsOver && !IsOnline) FinishLevel();
            }
            weatherView.Sync(Simulation);
            levelView.Sync(Simulation, input, CanAct, weatherView.RainAmount);
        }

        private void AnnounceWeatherChange()
        {
            string weather = Simulation.CurrentWeather()?.type;
            if (weather == announcedWeather) return;

            if (weather == "rain") Messages.Show(Loc.T("msg.rainStart"), 5);
            else if (weather == "wind") Messages.Show(Loc.T("msg.windStart"), 5);
            else if (announcedWeather == "rain") Messages.Show(Loc.T("msg.rainEnd"), 3);
            else Messages.Show(Loc.T("msg.windEnd"), 3);
            announcedWeather = weather;
        }

        private void OnGUI()
        {
            Event guiEvent = Event.current;
            // Take the mouse position and the state before drawing: the interface changes the GUI scale and may switch screens.
            Vector2 screenMouse = guiEvent.mousePosition;
            bool wasPlaying = CanAct;

            ui.Draw(guiEvent);
            if (wasPlaying) input.Handle(guiEvent, screenMouse);
        }

        private void OnSimEvent(SimEvent simEvent)
        {
            switch (simEvent)
            {
                case SimEvent.HiveCaptured: Messages.Show(Loc.T("msg.hiveCaptured"), 2); break;
                case SimEvent.GuardCaptured: Messages.Show(Loc.T("msg.guardCaptured"), 2); break;
                case SimEvent.HiveLost: Messages.Show(Loc.T("msg.hiveLost"), 3); break;
                case SimEvent.FlowerDepleted: Messages.Show(Loc.T("msg.flowerDepleted"), 2); break;
            }
        }
    }
}
