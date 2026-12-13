using System.Collections.Generic;
using SwarmWar.Core;
using UnityEngine;

namespace SwarmWar.Game
{
    /// <summary>
    /// IMGUI interface: HUD pills during a battle and the menu, help, brief, pause and result screens.
    /// Sizes are given for a layout 600 pixels high and are multiplied by the screen scale (method P); the scale also
    /// shrinks so that the layout is at least <see cref="WideDesignWidth"/> wide, or <see cref="NarrowDesignWidth"/>
    /// on an upright (narrow) screen, where the menus take one column of cards fewer and the HUD may take two rows.
    /// The look of the elements is described in <see cref="UiSkin"/>.
    /// </summary>
    internal class GameUi
    {
        private const float DesignHeight = 600f;
        private const float WideDesignWidth = 760f, NarrowDesignWidth = 400f;
        private const float NarrowBelowAspect = 0.85f;  // width / height of an upright screen (the same bound as the camera's)
        private const float CompactBelowWidth = 900f;   // on a narrow screen the HUD shortens its labels
        private const float TinyBelowWidth = 560f;      // and below this it drops the time goal too
        private const int LevelsPerMenuRow = 4, LevelsPerNarrowMenuRow = 2;
        private const float NarrowMessagesHeight = 112f;  // room for a four-line message
        private const float EnterSeconds = 0.18f;       // card appearance
        private const float StarPopSeconds = 0.3f, StarPopDelay = 0.17f;

        private readonly GameView game;
        private UiSkin skin;
        private float scale = -1f;
        private UiState shownState;
        private float stateSince;       // when the current screen was opened (Time.unscaledTime)
        private float surrenderAskedAt = -10f;  // online: the first press of "Surrender" asks, the second one within a few seconds surrenders
        private Rect cardRect;          // where the card was in the previous frame — the shadow goes under it
        private float fade = 1f;        // card opacity while it appears
        private bool narrow;            // an upright screen: phone or tablet held upright

        /// <summary>Fraction of the screen height the battle HUD takes at the top; the camera keeps the level below it.</summary>
        public float HudShare { get; private set; } = 36f / DesignHeight;

        /// <summary>Fraction of the screen height kept for messages at the bottom: on a narrow screen they wrap over the player's hives.</summary>
        public float BottomShare => narrow && scale > 0 ? P(NarrowMessagesHeight) / Screen.height : 0;

        /// <summary>Width of the screen in layout pixels.</summary>
        private float DesignWidth => Screen.width / scale;

        public GameUi(GameView game)
        {
            this.game = game;
        }

        /// <summary>Called from OnGUI.</summary>
        public void Draw(Event guiEvent)
        {
            narrow = Screen.width < Screen.height * NarrowBelowAspect;
            float wantedScale = Mathf.Min(Screen.height / DesignHeight, Screen.width / (narrow ? NarrowDesignWidth : WideDesignWidth));
            if (skin == null || !Mathf.Approximately(wantedScale, scale))
            {
                skin?.Dispose();
                scale = wantedScale;
                skin = new UiSkin(scale);
            }
            if (game.State != shownState)
            {
                shownState = game.State;
                stateSince = Time.unscaledTime;
                cardRect = default;
            }

            fade = 1f;
            if (game.State == UiState.Online) return;   // the site's room is shown over the empty meadow
            if (game.State == UiState.Play)
            {
                DrawHud();
                return;
            }

            Paint(new Rect(0, 0, Screen.width, Screen.height), Texture2D.whiteTexture, Palette.UiOverlay);
            DrawCard();

            if (game.State == UiState.Pause && PlayerInput.IsPauseKey(guiEvent)) game.State = UiState.Play;
        }

        /// <summary>A card in the middle of the screen with the current screen's content; it fades in, rising slightly.</summary>
        private void DrawCard()
        {
            float entered = Mathf.Clamp01((Time.unscaledTime - stateSince) / EnterSeconds);
            fade = 1 - (1 - entered) * (1 - entered);
            float slide = (1 - fade) * P(12);
            GUI.color = new Color(1, 1, 1, fade);

            if (cardRect.width > 0 && Event.current.type == EventType.Repaint)
            {
                float spread = P(5);
                var shadowRect = new Rect(cardRect.x - spread, cardRect.y + slide + P(7), cardRect.width + spread * 2, cardRect.height + spread);
                skin.Shadow.Draw(shadowRect, false, false, false, false);
            }

            GUILayout.BeginArea(new Rect(0, slide, Screen.width, Screen.height));
            GUILayout.FlexibleSpace();
            GUILayout.BeginHorizontal();
            GUILayout.FlexibleSpace();
            GUILayout.BeginVertical(skin.Card, GUILayout.Width(P(Mathf.Min(CardWidth(game.State), DesignWidth - 20))));
            switch (game.State)
            {
                case UiState.Menu: DrawMenu(); break;
                case UiState.Help: DrawHelp(); break;
                case UiState.Brief: DrawBrief(); break;
                case UiState.Pause: DrawPause(); break;
                case UiState.Result: DrawResult(); break;
            }
            GUILayout.EndVertical();
            if (Event.current.type == EventType.Repaint) cardRect = GUILayoutUtility.GetLastRect();
            GUILayout.FlexibleSpace();
            GUILayout.EndHorizontal();
            GUILayout.FlexibleSpace();
            GUILayout.EndArea();
            GUI.color = Color.white;
        }

        private static float CardWidth(UiState state)
        {
            switch (state)
            {
                case UiState.Menu: return 720;
                case UiState.Help: return 640;
                case UiState.Pause: return 380;
                default: return 520;
            }
        }

        // ---------- battle ----------
        private void DrawHud()
        {
            SwarmSim simulation = game.Simulation;
            LevelData level = simulation.Level;
            bool compact = DesignWidth < CompactBelowWidth, tiny = DesignWidth < TinyBelowWidth;
            float top = P(5), height = P(28), gap = P(6), inset = P(11);
            float x = P(8);

            // Level: its number (or "Online") dimmed, then the name in bold; narrow screens show only the first.
            string levelTag = game.IsOnline ? Loc.T("hud.online") : (game.LevelIndex + 1).ToString();
            string levelName = compact ? "" : LevelName(level);
            GUIStyle tagStyle = compact ? skin.PillTitle : skin.PillMuted;
            float tagWidth = tagStyle.CalcSize(new GUIContent(levelTag)).x;
            float nameGap = compact ? 0 : P(7);
            float nameWidth = compact ? 0 : skin.PillTitle.CalcSize(new GUIContent(levelName)).x;
            Rect pill = Pill(x, top, inset + tagWidth + nameGap + nameWidth + inset, height);
            GUI.Label(new Rect(pill.x + inset, top, tagWidth, height), levelTag, tagStyle);
            if (!compact) GUI.Label(new Rect(pill.x + inset + tagWidth + nameGap, top, nameWidth, height), levelName, skin.PillTitle);
            x = pill.xMax + gap;

            // Honey. Wide enough for three digits so the pills do not jump as the number grows.
            float icon = P(15);
            float honeyWidth = skin.PillNumber.CalcSize(new GUIContent("000")).x;
            pill = Pill(x, top, inset + icon + P(6) + honeyWidth + inset, height);
            Paint(Centered(pill.x + inset, top, icon, height), skin.Hexagon, Palette.UiHoney);
            GUI.Label(new Rect(pill.x + inset + icon + P(6), top, honeyWidth, height), Mathf.FloorToInt(simulation.Honey[SwarmSim.Player]).ToString(), skin.PillNumber);
            x = pill.xMax + gap;

            // Time and the stars the player can still earn; online, just the time of the battle.
            int time = Mathf.FloorToInt(simulation.Time);
            if (game.IsOnline)
            {
                string clock = (time / 60) + ":" + (time % 60).ToString("00");
                float clockWidth = skin.PillNumber.CalcSize(new GUIContent("00:00")).x;
                pill = Pill(x, top, inset + clockWidth + inset, height);
                GUI.Label(new Rect(pill.x + inset, top, clockWidth, height), clock, skin.PillNumber);
            }
            else
            {
                float twoStarLimit = level.par * 1.5f;
                int reachableStars = time <= level.par ? 3 : time <= twoStarLimit ? 2 : 1;
                string seconds = Loc.T("hud.seconds");
                string goalText = tiny ? "" : reachableStars == 3 ? "/ " + level.par + " " + seconds : reachableStars == 2 ? "/ " + Mathf.RoundToInt(twoStarLimit) + " " + seconds : seconds;
                float star = P(11), starsWidth = star * 3 + P(2) * 2;
                float timeWidth = skin.PillNumber.CalcSize(new GUIContent("000")).x;
                float goalWidth = tiny ? 0 : skin.PillMuted.CalcSize(new GUIContent("/ 000 " + seconds)).x + P(4);
                pill = Pill(x, top, inset + starsWidth + P(7) + timeWidth + goalWidth + inset, height);
                DrawStars(new Rect(pill.x + inset, top, starsWidth, height), reachableStars, star, P(2), false, new Color(1, 1, 1, 0.22f));
                GUI.Label(new Rect(pill.x + inset + starsWidth + P(7), top, timeWidth, height), time.ToString(), skin.PillNumber);
                GUI.Label(new Rect(pill.x + inset + starsWidth + P(7) + timeWidth + P(4), top, goalWidth, height), goalText, skin.PillMuted);
            }
            x = pill.xMax + gap;

            // How many nodes each side holds: a colored dot and a number.
            var owners = new List<int> { SwarmSim.Player };
            foreach (var ai in level.ai) owners.Add(ai.owner);
            if (game.IsOnline) owners.Add(SwarmSim.Player + 1);
            float dot = P(12);
            float countWidth = skin.PillNumber.CalcSize(new GUIContent("00")).x;
            float ownerWidth = dot + P(5) + countWidth;
            pill = Pill(x, top, inset + owners.Count * ownerWidth + (owners.Count - 1) * P(8) + inset, height);
            float ownerX = pill.x + inset;
            float pillsRight = pill.xMax;
            foreach (int owner in owners)
            {
                Paint(Centered(ownerX, top, dot, height), skin.Dot, Palette.OwnerFill[owner]);
                GUI.Label(new Rect(ownerX + dot + P(5), top, countWidth, height), CountNodesOwnedBy(simulation, owner).ToString(), skin.PillNumber);
                ownerX += ownerWidth + P(8);
            }

            // Buttons on the right; when the pills leave no room for them, they go to a second row.
            float pauseWidth = P(compact ? 64 : 96), speedWidth = P(compact ? 70 : 136);
            if (game.IsOnline)
            {
                // One button online: there is no pause or speed-up in a battle between two people.
                pauseWidth = P(compact ? 112 : 150);
                speedWidth = -gap;
            }
            float buttonTop = P(3), buttonHeight = P(31);
            float right = Screen.width - P(8);
            if (pillsRight + gap + speedWidth + gap + pauseWidth > right) buttonTop += P(36);
            float hudBottom = buttonTop + buttonHeight + P(2);
            HudShare = hudBottom / Screen.height;
            if (game.IsOnline)
            {
                if (game.CanAct)
                {
                    bool asking = Time.unscaledTime - surrenderAskedAt < 3f;
                    if (GUI.Button(new Rect(right - pauseWidth, buttonTop, pauseWidth, buttonHeight), Loc.T(asking ? "hud.surrenderSure" : "hud.surrender"), skin.HudButton))
                    {
                        if (asking) game.Surrender();
                        surrenderAskedAt = asking ? -10f : Time.unscaledTime;
                    }
                }
            }
            else
            {
                if (GUI.Button(new Rect(right - pauseWidth, buttonTop, pauseWidth, buttonHeight), compact ? "P" : Loc.T("hud.pause"), skin.HudButton)) game.State = UiState.Pause;
                string speedText = compact ? "x" + game.GameSpeed + " (F)" : Loc.T("hud.speed", game.GameSpeed);
                if (GUI.Button(new Rect(right - pauseWidth - gap - speedWidth, buttonTop, speedWidth, buttonHeight), speedText, skin.HudButton)) game.ToggleSpeed();
            }

            // Weather — a prominent pill under the HUD, centered.
            WeatherData weather = simulation.CurrentWeather();
            if (weather != null)
            {
                bool rain = weather.type == "rain";
                var title = new GUIContent(Loc.T(rain ? "hud.rain" : "hud.wind"));
                var hint = new GUIContent(Loc.T(rain ? "hud.rainHint" : "hud.windHint"));
                float titleWidth = skin.AlertTitle.CalcSize(title).x, hintWidth = skin.AlertText.CalcSize(hint).x, spacing = P(8);
                RectOffset padding = skin.Alert.padding;
                float alertHeight = skin.Alert.CalcSize(title).y;
                var alert = new Rect(0, hudBottom + P(6), padding.left + titleWidth + spacing + hintWidth + padding.right, alertHeight);
                alert.x = (Screen.width - alert.width) / 2;
                GUI.Label(alert, GUIContent.none, skin.Alert);
                float textY = alert.y + padding.top, textHeight = alert.height - padding.vertical;
                GUI.Label(new Rect(alert.x + padding.left, textY, titleWidth, textHeight), title, skin.AlertTitle);
                GUI.Label(new Rect(alert.x + padding.left + titleWidth + spacing, textY, hintWidth, textHeight), hint, skin.AlertText);
            }

            // Messages at the bottom: the newest is the lowest and the brightest. A long one wraps to the screen width.
            float bottom = Screen.height - P(16), maxWidth = Screen.width - P(16);
            for (int i = 0; i < game.Messages.Count; i++)
            {
                var content = new GUIContent(game.Messages[i]);
                float width = Mathf.Min(skin.Toast.CalcSize(content).x, maxWidth);
                float toastHeight = skin.Toast.CalcHeight(content, width);
                bottom -= toastHeight;
                GUI.color = new Color(1, 1, 1, 1 - 0.22f * i);
                GUI.Label(new Rect((Screen.width - width) / 2, bottom, width, toastHeight), content, skin.Toast);
                bottom -= P(5);
            }
            GUI.color = Color.white;
        }

        /// <summary>A dark translucent HUD pill. Returns its rectangle.</summary>
        private Rect Pill(float x, float y, float width, float height)
        {
            var rect = new Rect(x, y, width, height);
            GUI.Label(rect, GUIContent.none, skin.Pill);
            return rect;
        }

        private static string LevelName(LevelData level)
        {
            return Loc.Pick(level.name, level.nameEn);
        }

        private static int CountNodesOwnedBy(SwarmSim simulation, int owner)
        {
            int count = 0;
            foreach (var node in simulation.Nodes)
                if (node.Owner == owner) count++;
            return count;
        }

        // ---------- screens ----------
        private void DrawMenu()
        {
            LevelData[] levels = game.Levels;
            DrawLogo();
            GUILayout.Label(Loc.T("game.title"), skin.Display);
            GUILayout.Label(Loc.T("game.tagline"), skin.Body);
            Space(14);

            int perRow = narrow ? LevelsPerNarrowMenuRow : LevelsPerMenuRow;
            for (int rowStart = 0; rowStart < levels.Length; rowStart += perRow)
            {
                GUILayout.BeginHorizontal();
                GUILayout.FlexibleSpace();
                int rowEnd = Mathf.Min(levels.Length, rowStart + perRow);
                for (int i = rowStart; i < rowEnd; i++) DrawLevelCard(i);
                GUILayout.FlexibleSpace();
                GUILayout.EndHorizontal();
            }

            Space(12);
            GUILayout.BeginHorizontal();
            GUILayout.FlexibleSpace();
            float buttonWidth = narrow ? 150 : 190;
            if (Button(Loc.T("menu.help"), skin.Secondary, buttonWidth, 44)) game.State = UiState.Help;
            Space(10);
            if (Button(Loc.T("menu.language"), skin.Secondary, buttonWidth, 44)) Loc.Toggle();
            GUILayout.FlexibleSpace();
            GUILayout.EndHorizontal();
            // Resetting progress is a dangerous action, so it is an unobtrusive text, not a button next to the main ones.
            if (CenterButton(Loc.T("menu.reset"), skin.Ghost, 190, 30)) Progress.Reset(levels.Length);
            if (WebBridge.IsEmbedded && CenterButton(Loc.T("menu.toSite"), skin.Ghost, 190, 30)) game.ExitToSite();
        }

        /// <summary>Three honeycomb cells above the game title.</summary>
        private void DrawLogo()
        {
            float cell = P(30), stepX = cell * 0.92f, stepY = cell * 0.8f;
            Rect area = GUILayoutUtility.GetRect(cell + stepX, cell + stepY, GUILayout.ExpandWidth(true));
            float left = area.center.x - (cell + stepX) / 2;
            Paint(new Rect(left, area.y, cell, cell), skin.Hexagon, Palette.UiHoney);
            Paint(new Rect(left + stepX, area.y, cell, cell), skin.Hexagon, Palette.UiHoneyEdge);
            Paint(new Rect(left + stepX / 2, area.y + stepY, cell, cell), skin.Hexagon, Palette.UiOutline);
        }

        /// <summary>Level card: the number in a honeycomb cell, the stars and the name. A locked level is pale and cannot be clicked.</summary>
        private void DrawLevelCard(int index)
        {
            bool unlocked = Progress.IsUnlocked(index);
            Rect rect = GUILayoutUtility.GetRect(P(150), P(108), skin.LevelCard, GUILayout.Width(P(150)), GUILayout.Height(P(108)));

            GUI.enabled = unlocked;
            if (GUI.Button(rect, GUIContent.none, skin.LevelCard)) game.OpenBrief(index);
            GUI.enabled = true;

            Color savedColor = GUI.color;
            float savedFade = fade;
            if (!unlocked)
            {
                fade *= 0.45f;
                GUI.color = new Color(1, 1, 1, fade);
            }

            float cell = P(42);
            var cellRect = new Rect(rect.center.x - cell / 2, rect.y + P(9), cell, cell);
            Paint(cellRect, skin.Hexagon, unlocked ? Palette.UiHoney : Palette.UiStarEmpty);
            GUI.Label(cellRect, (index + 1).ToString(), skin.CardNumber);
            if (unlocked) DrawStars(new Rect(rect.x, rect.y + P(55), rect.width, P(16)), Progress.Stars(index), P(15), P(3), false, Palette.UiStarEmpty);
            float nameTop = unlocked ? P(75) : P(62);
            GUI.Label(new Rect(rect.x + P(6), rect.y + nameTop, rect.width - P(12), P(18)), unlocked ? LevelName(game.Levels[index]) : Loc.T("menu.locked"), skin.CardName);

            fade = savedFade;
            GUI.color = savedColor;
        }

        private void DrawHelp()
        {
            GUILayout.Label(Loc.T("menu.help"), skin.Title);
            Space(8);
            HelpLine(Loc.T("help.count"));
            HelpLine(Loc.T("help.routes"));
            HelpLine(Loc.T("help.honey"));
            HelpLine(Loc.T("help.clump"));
            HelpLine(Loc.T("help.cancel"));
            Space(14);
            if (CenterButton(Loc.T("common.back"), skin.Secondary, 220, 44)) game.State = UiState.Menu;
        }

        /// <summary>A help paragraph with a honeycomb bullet on the left.</summary>
        private void HelpLine(string text)
        {
            GUILayout.BeginHorizontal();
            Rect bullet = GUILayoutUtility.GetRect(P(26), P(22), GUILayout.Width(P(26)));
            Paint(new Rect(bullet.x, bullet.y + P(5), P(13), P(13)), skin.Hexagon, Palette.UiHoneyEdge);
            GUILayout.Label(text, skin.BodyLeft);
            GUILayout.EndHorizontal();
            Space(5);
        }

        private void DrawBrief()
        {
            int index = game.BriefLevelIndex;
            LevelData level = game.Levels[index];
            GUILayout.Label(Loc.T("brief.level", index + 1), skin.Tag);
            GUILayout.Label(LevelName(level), skin.Title);
            Space(4);
            GUILayout.Label(Loc.Pick(level.hint, level.hintEn), skin.Body);
            Space(14);

            // Enemies — chips in the side's color.
            GUILayout.BeginHorizontal();
            GUILayout.FlexibleSpace();
            foreach (var ai in level.ai)
            {
                var content = new GUIContent(Loc.T("owner." + ai.owner));
                Rect chip = GUILayoutUtility.GetRect(content, skin.Chip, GUILayout.ExpandWidth(false));
                GUI.Label(chip, content, skin.Chip);
                Paint(Centered(chip.x + P(10), chip.y, P(12), chip.height), skin.Dot, Palette.OwnerFill[ai.owner]);
            }
            GUILayout.FlexibleSpace();
            GUILayout.EndHorizontal();
            Space(10);

            // How many stars for which time.
            GUILayout.BeginHorizontal();
            GUILayout.FlexibleSpace();
            StarGoal(3, Loc.T("brief.within", level.par));
            Space(22);
            StarGoal(2, Loc.T("brief.within", Mathf.RoundToInt(level.par * 1.5f)));
            GUILayout.FlexibleSpace();
            GUILayout.EndHorizontal();
            Space(18);

            if (CenterButton(Loc.T("brief.start"), skin.Primary, 250, 52)) game.StartLevel(index);
            if (CenterButton(Loc.T("common.back"), skin.Secondary, 250, 44)) game.State = UiState.Menu;
        }

        /// <summary>Three small stars (how many of them are gold) and a caption on the right.</summary>
        private void StarGoal(int stars, string text)
        {
            float star = P(16), gap = P(2), rowHeight = P(20);
            Rect rect = GUILayoutUtility.GetRect(star * 3 + gap * 2, rowHeight, GUILayout.ExpandWidth(false));
            DrawStars(rect, stars, star, gap, false, Palette.UiStarEmpty);
            Space(6);
            GUILayout.Label(text, skin.Caption, GUILayout.Height(rowHeight), GUILayout.ExpandWidth(false));
        }

        private void DrawPause()
        {
            GUILayout.Label(Loc.T("pause.title"), skin.Title);
            Space(10);
            if (CenterButton(Loc.T("pause.continue"), skin.Primary, 250, 52)) game.State = UiState.Play;
            if (CenterButton(Loc.T("common.restart"), skin.Secondary, 250, 44)) game.StartLevel(game.LevelIndex);
            if (CenterButton(Loc.T("common.toMap"), skin.Secondary, 250, 44)) game.State = UiState.Menu;
        }

        private void DrawResult()
        {
            SwarmSim simulation = game.Simulation;
            bool isLastLevel = game.LevelIndex == game.Levels.Length - 1;
            bool isWon = simulation.IsWon;

            GUILayout.Label(Loc.T(isWon ? "result.victory" : "result.defeat"), skin.Tag);
            GUILayout.Label(Loc.T(isWon ? "result.won" : "result.lost"), skin.Title);
            if (isWon)
            {
                Space(6);
                Rect stars = GUILayoutUtility.GetRect(P(200), P(56), GUILayout.ExpandWidth(true));
                DrawStars(stars, simulation.Stars, P(52), P(8), true, Palette.UiStarEmpty);
                Space(4);
            }
            GUILayout.Label(Loc.T("result.time", Mathf.FloorToInt(simulation.Time)), skin.Body);
            if (isWon && isLastLevel) GUILayout.Label(Loc.T("result.finale"), skin.Body);
            Space(16);

            bool hasNextLevel = isWon && !isLastLevel;
            if (hasNextLevel && CenterButton(Loc.T("result.next"), skin.Primary, 250, 52)) game.OpenBrief(game.LevelIndex + 1);
            if (CenterButton(Loc.T("common.restart"), hasNextLevel ? skin.Secondary : skin.Primary, 250, hasNextLevel ? 44 : 52)) game.StartLevel(game.LevelIndex);
            if (CenterButton(Loc.T("common.toMap"), skin.Secondary, 250, 44)) game.State = UiState.Menu;
        }

        // ---------- helpers ----------
        /// <summary>A layout size in screen pixels.</summary>
        private float P(float designPixels)
        {
            return Mathf.Round(designPixels * scale);
        }

        private void Space(float designPixels)
        {
            GUILayout.Space(P(designPixels));
        }

        private bool Button(string text, GUIStyle style, float width, float height)
        {
            return GUILayout.Button(text, style, GUILayout.Width(P(width)), GUILayout.Height(P(height)));
        }

        /// <summary>A button centered in its row. Returns true if it was clicked.</summary>
        private bool CenterButton(string text, GUIStyle style, float width, float height)
        {
            GUILayout.BeginHorizontal();
            GUILayout.FlexibleSpace();
            bool clicked = Button(text, style, width, height);
            GUILayout.FlexibleSpace();
            GUILayout.EndHorizontal();
            return clicked;
        }

        /// <summary>A square with side <paramref name="size"/>, centered vertically in the row.</summary>
        private static Rect Centered(float x, float rowTop, float size, float rowHeight)
        {
            return new Rect(x, rowTop + (rowHeight - size) / 2, size, size);
        }

        /// <summary>Draws a picture in the given color, taking the opacity of the appearing card into account.</summary>
        private void Paint(Rect rect, Texture texture, Color color)
        {
            if (Event.current.type != EventType.Repaint) return;
            Color saved = GUI.color;
            color.a *= fade;
            GUI.color = color;
            GUI.DrawTexture(rect, texture);
            GUI.color = saved;
        }

        /// <summary>
        /// A row of three stars centered in <paramref name="row"/>: <paramref name="filled"/> gold ones, the rest empty.
        /// With <paramref name="pop"/> the gold ones appear one by one, "popping" (result screen).
        /// </summary>
        private void DrawStars(Rect row, int filled, float size, float gap, bool pop, Color emptyColor)
        {
            float left = row.center.x - (size * 3 + gap * 2) / 2;
            for (int i = 0; i < 3; i++)
            {
                var rect = new Rect(left + i * (size + gap), row.center.y - size / 2, size, size);
                Paint(rect, skin.Star, emptyColor);
                if (i >= filled) continue;

                float grow = 1f;
                if (pop)
                {
                    float progress = Mathf.Clamp01((Time.unscaledTime - stateSince - EnterSeconds - i * StarPopDelay) / StarPopSeconds);
                    if (progress <= 0) continue;
                    // A curve with overshoot: the star slightly exceeds its size and settles back.
                    const float overshoot = 1.9f;
                    float back = progress - 1;
                    grow = 1 + (overshoot + 1) * back * back * back + overshoot * back * back;
                }
                float grown = size * grow;
                Paint(new Rect(rect.center.x - grown / 2, rect.center.y - grown / 2, grown, grown), skin.Star, Palette.UiStar);
            }
        }
    }
}
