using System;
using SwarmWar.Core;
using UnityEngine;

namespace SwarmWar.Game
{
    internal enum UiState { Menu, Help, Brief, Play, Pause, Result }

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
            Simulation = new SwarmSim(level, balance, Environment.TickCount);
            Simulation.EventHappened += OnSimEvent;
            Simulation.BeeKilled += levelView.ShowDeathPuff;
            Simulation.NodeHit += levelView.ShowHit;
            cameraRig.Focus(level);
            levelView.Load(level, index, Simulation);

            Messages.Show(Loc.Pick(level.hint, level.hintEn), 12);
            State = UiState.Play;
        }

        internal void ToggleSpeed()
        {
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
            if (cameraRig.Fit() && Simulation != null) levelView.Load(Levels[LevelIndex], LevelIndex, Simulation);
            Messages.Tick(Time.deltaTime);
            if (Simulation == null) return;

            if (State == UiState.Play)
            {
                float deltaTime = Mathf.Min(Time.deltaTime, MaxFrameTime);
                for (int step = 0; step < GameSpeed; step++) Simulation.Update(deltaTime);
                AnnounceWeatherChange();
                if (Simulation.IsOver) FinishLevel();
            }
            weatherView.Sync(Simulation);
            levelView.Sync(Simulation, input, State == UiState.Play, weatherView.RainAmount);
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
            bool wasPlaying = State == UiState.Play;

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
