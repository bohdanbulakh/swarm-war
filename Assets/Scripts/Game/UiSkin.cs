using System;
using System.Collections.Generic;
using UnityEngine;

namespace SwarmWar.Game
{
    /// <summary>
    /// The look of the interface: fonts, cards, buttons, icons. The theme is honey and wood: cream cards with a brown
    /// outline, an amber primary button, honeycomb hexagons instead of standard frames.
    /// All images are drawn in code directly at the size needed for the screen height, so text and corners
    /// stay crisp at any resolution (rather than being stretched from a small layout).
    /// </summary>
    internal class UiSkin
    {
        public readonly Texture2D Star, Dot, Hexagon;
        public readonly GUIStyle Card, Shadow, Primary, Secondary, Ghost, HudButton, LevelCard, Chip, Pill, Toast, Alert, AlertTitle, AlertText;
        public readonly GUIStyle Display, Title, Tag, Body, BodyLeft, Caption, CardNumber, CardName;
        public readonly GUIStyle PillTitle, PillNumber, PillMuted;

        private readonly float scale;
        private readonly Font heavy, regular;
        private readonly List<Texture2D> textures = new List<Texture2D>();

        /// <param name="scale">How many times taller the screen is than the layout (600 pixels).</param>
        public UiSkin(float scale)
        {
            this.scale = scale;
            heavy = LoadFont("NotoSansDisplay-ExtraBold");
            regular = LoadFont("NotoSansDisplay-SemiBold");

            Star = Shape(96, StarShape);
            Dot = Shape(48, (x, y) => 0.92f - Mathf.Sqrt(x * x + y * y));
            Hexagon = Shape(128, (x, y) => 0.85f - Mathf.Max(Mathf.Abs(x), 0.5f * Mathf.Abs(x) + 0.866f * Mathf.Abs(y)));

            Card = Surface(Rounded(20, Palette.UiCard, Palette.UiCardEdge, 6, Palette.UiOutline, 2), 24);
            Card.padding = new RectOffset(S(30), S(30), S(26), S(30));
            Shadow = Surface(Rounded(24, new Color(0, 0, 0, 0.32f), Color.clear, 0, Color.clear, 0), 26);

            Primary = Button(Palette.UiHoney, Palette.UiHoneyEdge, Palette.UiHoneyOutline, 18, 14, 6);
            Secondary = Button(Palette.UiWood, Palette.UiWoodEdge, Palette.UiOutline, 16, 13, 5);
            HudButton = Button(Palette.UiWood, Palette.UiWoodEdge, Palette.UiOutline, 14, 10, 4);
            HudButton.margin = new RectOffset();
            LevelCard = Button(Palette.UiWood, Palette.UiWoodEdge, Palette.UiOutline, 14, 14, 5);

            Ghost = Text(regular, 14, Palette.UiMuted, TextAnchor.MiddleCenter, false);
            Ghost.hover.textColor = Ghost.active.textColor = Palette.UiInk;
            Ghost.padding = new RectOffset(S(12), S(12), S(6), S(6));

            Chip = Surface(Rounded(13, Palette.UiChip, Color.clear, 0, Color.clear, 0), 14);
            Chip.padding = new RectOffset(S(28), S(12), S(4), S(5));
            Chip.margin = new RectOffset(S(4), S(4), S(2), S(2));
            SetText(Chip, regular, 14, Palette.UiInk, TextAnchor.MiddleLeft);

            Pill = Surface(Rounded(14, Palette.UiPill, Color.clear, 0, Palette.UiPillOutline, 1), 15);
            Toast = Surface(Rounded(16, Palette.UiPill, Color.clear, 0, Palette.UiPillOutline, 1), 17);
            Toast.padding = new RectOffset(S(18), S(18), S(6), S(7));
            SetText(Toast, regular, 15, Palette.UiText, TextAnchor.MiddleCenter);
            Toast.wordWrap = true;      // long hints wrap on a narrow screen
            Alert = Surface(Rounded(15, Palette.UiHoney, Color.clear, 0, Palette.UiHoneyOutline, 2), 16);
            Alert.padding = new RectOffset(S(18), S(18), S(5), S(6));
            SetText(Alert, heavy, 14, Palette.UiInk, TextAnchor.MiddleCenter);
            AlertTitle = Text(heavy, 14, Palette.UiInk, TextAnchor.MiddleLeft, false);
            AlertText = Text(regular, 14, Palette.UiInk, TextAnchor.MiddleLeft, false);
            AlertTitle.margin = AlertText.margin = new RectOffset();

            Display = Text(heavy, 44, Palette.UiInk, TextAnchor.MiddleCenter, true);
            Title = Text(heavy, 32, Palette.UiInk, TextAnchor.MiddleCenter, true);
            Tag = Text(heavy, 12, Palette.UiAccentText, TextAnchor.MiddleCenter, false);
            Body = Text(regular, 16, Palette.UiInk, TextAnchor.MiddleCenter, true);
            BodyLeft = Text(regular, 15, Palette.UiInk, TextAnchor.UpperLeft, true);
            Caption = Text(regular, 13, Palette.UiMuted, TextAnchor.MiddleCenter, false);
            CardNumber = Text(heavy, 19, Palette.UiInk, TextAnchor.MiddleCenter, false);
            CardName = Text(regular, 12, Palette.UiMuted, TextAnchor.MiddleCenter, false);
            CardName.clipping = TextClipping.Clip;

            PillTitle = Text(heavy, 14, Palette.UiText, TextAnchor.MiddleLeft, false);
            PillNumber = Text(heavy, 15, Palette.UiText, TextAnchor.MiddleLeft, false);
            Color dimmed = Palette.UiText;
            dimmed.a = 0.65f;
            PillMuted = Text(regular, 13, dimmed, TextAnchor.MiddleLeft, false);
            PillTitle.margin = PillNumber.margin = PillMuted.margin = new RectOffset();
        }

        /// <summary>Releases the images. Called when the window size has changed and the skin is rebuilt.</summary>
        public void Dispose()
        {
            foreach (var texture in textures) UnityEngine.Object.Destroy(texture);
            textures.Clear();
        }

        // ---------- styles ----------
        /// <summary>A layout size in screen pixels, at least one.</summary>
        private int S(float designPixels)
        {
            return Mathf.Max(1, Mathf.RoundToInt(designPixels * scale));
        }

        private static Font LoadFont(string name)
        {
            Font font = Resources.Load<Font>("Fonts/" + name);
            return font != null ? font : Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
        }

        private GUIStyle Text(Font font, int size, Color color, TextAnchor anchor, bool wrap)
        {
            var style = new GUIStyle { wordWrap = wrap, richText = false, margin = new RectOffset(0, 0, S(3), S(3)) };
            SetText(style, font, size, color, anchor);
            return style;
        }

        private void SetText(GUIStyle style, Font font, int size, Color color, TextAnchor anchor)
        {
            style.font = font;
            style.fontSize = S(size);
            style.alignment = anchor;
            style.normal.textColor = style.hover.textColor = style.active.textColor = style.focused.textColor = color;
        }

        /// <summary>A style with a background image whose corners don't stretch.</summary>
        private GUIStyle Surface(Texture2D background, int border)
        {
            int edge = S(border);
            var style = new GUIStyle { border = new RectOffset(edge, edge, edge, edge) };
            style.normal.background = background;
            return style;
        }

        /// <summary>
        /// A "brick" button: a darker bottom edge gives it depth; it lightens under the cursor,
        /// darkens when pressed and the edge becomes thin — the button "sinks".
        /// </summary>
        private GUIStyle Button(Color fill, Color edge, Color outline, int fontSize, int radius, int edgeHeight)
        {
            GUIStyle style = Surface(Rounded(radius, fill, edge, edgeHeight, outline, 2), radius + 2);
            style.hover.background = Rounded(radius, Color.Lerp(fill, Color.white, 0.3f), edge, edgeHeight, outline, 2);
            style.active.background = Rounded(radius, Color.Lerp(fill, edge, 0.5f), edge, 1, outline, 2);
            style.padding = new RectOffset(S(14), S(14), S(4), S(edgeHeight + 4));
            style.margin = new RectOffset(S(6), S(6), S(5), S(5));
            SetText(style, heavy, fontSize, Palette.UiInk, TextAnchor.MiddleCenter);
            return style;
        }

        // ---------- images ----------
        /// <summary>
        /// A rounded rectangle with anti-aliased edges. The image is minimal in size: the corners plus a bit of the middle;
        /// IMGUI stretches the rest. <paramref name="edgeHeight"/> is the height of the darker strip at the bottom.
        /// All sizes are layout sizes; here they are multiplied by the screen scale.
        /// </summary>
        private Texture2D Rounded(int radius, Color fill, Color edge, int edgeHeight, Color outline, int outlineWidth)
        {
            int cornerRadius = S(radius);
            int edgeRows = edgeHeight > 0 ? S(edgeHeight) : 0;
            int outlineRows = outlineWidth > 0 ? S(outlineWidth) : 0;
            int size = cornerRadius * 2 + 4;
            float half = size / 2f;

            var pixels = new Color[size * size];
            for (int row = 0; row < size; row++)
            {
                for (int column = 0; column < size; column++)
                {
                    // Distance to the edge of the rounded rectangle: negative inside.
                    float dx = Mathf.Max(Mathf.Abs(column + 0.5f - half) - (half - cornerRadius), 0);
                    float dy = Mathf.Max(Mathf.Abs(row + 0.5f - half) - (half - cornerRadius), 0);
                    float distance = Mathf.Sqrt(dx * dx + dy * dy) - cornerRadius;

                    Color color = row < edgeRows + outlineRows ? edge : fill;   // row 0 is the bottom of the image
                    if (outlineRows > 0) color = Color.Lerp(color, outline, Mathf.Clamp01(distance + outlineRows + 0.5f));
                    color.a *= Mathf.Clamp01(0.5f - distance);
                    pixels[row * size + column] = color;
                }
            }
            return MakeTexture(size, pixels);
        }

        /// <summary>A white shape on a transparent background; <paramref name="shape"/> is positive inside the shape (coordinates -1..1).</summary>
        private Texture2D Shape(int size, Func<float, float, float> shape)
        {
            var pixels = new Color[size * size];
            for (int row = 0; row < size; row++)
            {
                for (int column = 0; column < size; column++)
                {
                    float x = (column + 0.5f) / size * 2 - 1, y = (row + 0.5f) / size * 2 - 1;
                    pixels[row * size + column] = new Color(1, 1, 1, Mathf.Clamp01(shape(x, y) * size / 2f + 0.5f));
                }
            }
            return MakeTexture(size, pixels);
        }

        /// <summary>A five-pointed star with a point facing up: the distance to the nearest side, positive inside.</summary>
        private static float StarShape(float x, float y)
        {
            const float outer = 0.96f, inner = 0.44f;
            const float sector = 2 * Mathf.PI / 5;
            float angle = Mathf.Atan2(x, y);                                                   // 0 is up
            float fromRay = Mathf.Abs(Mathf.Repeat(angle + sector / 2, sector) - sector / 2);  // 0 on a ray, sector/2 in a notch

            // A side of the star is the straight line from a ray's tip to the adjacent notch.
            Vector2 tip = new Vector2(0, outer);
            Vector2 notch = new Vector2(Mathf.Sin(sector / 2), Mathf.Cos(sector / 2)) * inner;
            Vector2 point = new Vector2(Mathf.Sin(fromRay), Mathf.Cos(fromRay)) * Mathf.Sqrt(x * x + y * y);
            Vector2 side = notch - tip;
            return (side.y * (point.x - tip.x) - side.x * (point.y - tip.y)) / side.magnitude;
        }

        private Texture2D MakeTexture(int size, Color[] pixels)
        {
            var texture = new Texture2D(size, size, TextureFormat.RGBA32, true)
            {
                filterMode = FilterMode.Trilinear,
                wrapMode = TextureWrapMode.Clamp,
                hideFlags = HideFlags.HideAndDontSave
            };
            texture.SetPixels(pixels);
            texture.Apply();
            textures.Add(texture);
            return texture;
        }
    }
}
