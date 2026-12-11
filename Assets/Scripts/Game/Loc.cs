using System.Collections.Generic;
using UnityEngine;

namespace SwarmWar.Game
{
    internal enum Language { Ukrainian, English }

    /// <summary>
    /// Interface language. Every text the player sees goes through <see cref="T(string)"/>, so the code holds
    /// only keys; the texts themselves live in the table below, one row per key: Ukrainian, then English.
    /// The choice is saved in PlayerPrefs; on the first launch it follows the system language.
    /// </summary>
    internal static class Loc
    {
        private const string PrefsKey = "language";

        public static Language Language { get; private set; }

        static Loc()
        {
            Language fallback = Application.systemLanguage == SystemLanguage.Ukrainian ? Language.Ukrainian : Language.English;
            Language = (Language)PlayerPrefs.GetInt(PrefsKey, (int)fallback);
        }

        /// <summary>Takes the site's language (the game embedded in the site follows it).</summary>
        public static void Use(Language language)
        {
            Language = language;
        }

        public static void Toggle()
        {
            Language = Language == Language.Ukrainian ? Language.English : Language.Ukrainian;
            PlayerPrefs.SetInt(PrefsKey, (int)Language);
            PlayerPrefs.Save();
        }

        /// <summary>Text for <paramref name="key"/> in the current language; the key itself if it is unknown.</summary>
        public static string T(string key)
        {
            return Texts.TryGetValue(key, out string[] variants) ? variants[(int)Language] : key;
        }

        /// <summary>Text with placeholders ({0}, {1}) filled in.</summary>
        public static string T(string key, params object[] args)
        {
            return string.Format(T(key), args);
        }

        /// <summary>Picks one of two ready texts (level names and hints come from the level files in both languages).</summary>
        public static string Pick(string ukrainian, string english)
        {
            return Language == Language.English && !string.IsNullOrEmpty(english) ? english : ukrainian;
        }

        private static readonly Dictionary<string, string[]> Texts = new Dictionary<string, string[]>
        {
            // Menu
            { "game.title", new[] { "Війна роїв", "Swarm War" } },
            { "game.tagline", new[] {
                "Захоплюйте вулики потоками бджіл, збирайте мед і виженіть шершнів та ос із галявини.",
                "Capture hives with streams of bees, gather honey and drive the hornets and wasps off the meadow." } },
            { "menu.help", new[] { "Як грати", "How to play" } },
            { "menu.reset", new[] { "Скинути прогрес", "Reset progress" } },
            { "menu.locked", new[] { "закрито", "locked" } },
            { "menu.language", new[] { "English", "Українська" } },   // the button names the language it switches to
            { "common.back", new[] { "Назад", "Back" } },

            // How to play
            { "help.count", new[] {
                "Число на вулику — скільки в ньому бджіл. Воно саме росте.",
                "The number on a hive is how many bees it holds. It grows on its own." } },
            { "help.routes", new[] {
                "Клікніть свій вулик, щоб виділити його, а потім ціль — бджоли полетять туди потоком. Можна й просто протягнути від вулика до цілі. Чужий вулик бджоли послаблюють і на нулі захоплюють, свій — підсилюють.",
                "Click your hive to select it, then click a target — bees will stream there. You can also just drag from the hive to the target. Bees weaken another side's hive and capture it at zero; they reinforce your own." } },
            { "help.honey", new[] {
                "Маршрут до клумби приносить мед. Коли меду вистачає, над вуликом з'являється зелена кнопка зі стрілкою — вона покращує його: швидший ріст, більша місткість, більше маршрутів одночасно.",
                "A route to a flower bed brings honey. When you have enough, a green arrow button appears above the hive — it upgrades the hive: faster growth, more room, more routes at once." } },
            { "help.clump", new[] {
                "Клубок: якщо в ціль за секунду прилітає шість і більше бджіл, кожна б'є в півтора раза сильніше.",
                "Clump: when six or more bees reach a target within a second, each one hits one and a half times harder." } },
            { "help.cancel", new[] {
                "Скасувати маршрут — клікнути по лінії або перерізати її: затиснути кнопку миші й провести впоперек. Правий клік по вулику скасовує всі його маршрути. F — швидкість ×2, P — пауза.",
                "To cancel a route, click its line or cut it: hold the mouse button and swipe across. Right-click a hive to cancel all its routes. F — speed ×2, P — pause." } },

            // Level brief
            { "brief.level", new[] { "РІВЕНЬ {0}", "LEVEL {0}" } },
            { "brief.within", new[] { "до {0} с", "within {0} s" } },
            { "brief.start", new[] { "Почати", "Start" } },

            // Pause and result
            { "pause.title", new[] { "Пауза", "Paused" } },
            { "pause.continue", new[] { "Продовжити", "Continue" } },
            { "common.restart", new[] { "Заново", "Restart" } },
            { "common.toMap", new[] { "До карти", "Level map" } },
            { "result.victory", new[] { "ПЕРЕМОГА", "VICTORY" } },
            { "result.defeat", new[] { "ПОРАЗКА", "DEFEAT" } },
            { "result.won", new[] { "Галявина ваша!", "The meadow is yours!" } },
            { "result.lost", new[] { "Усі ваші вулики втрачено", "All your hives are lost" } },
            { "result.time", new[] { "Час: {0} с", "Time: {0} s" } },
            { "result.finale", new[] {
                "Матку переможено, галявина знову належить бджолам. Дякуємо за гру!",
                "The queen is defeated and the meadow belongs to the bees again. Thanks for playing!" } },
            { "result.next", new[] { "Наступний рівень", "Next level" } },

            // HUD
            { "hud.pause", new[] { "Пауза (P)", "Pause (P)" } },
            { "hud.speed", new[] { "Швидкість ×{0} (F)", "Speed ×{0} (F)" } },
            { "hud.seconds", new[] { "с", "s" } },
            { "hud.surrender", new[] { "Здатися", "Surrender" } },
            { "hud.surrenderSure", new[] { "Точно здатися?", "Really surrender?" } },
            { "hud.online", new[] { "Онлайн", "Online" } },
            { "menu.toSite", new[] { "На головну", "Home" } },
            { "hud.rain", new[] { "ДОЩ", "RAIN" } },
            { "hud.rainHint", new[] { "ніхто не вилітає з вуликів", "no one leaves the hives" } },
            { "hud.wind", new[] { "ВІТЕР", "WIND" } },
            { "hud.windHint", new[] { "проти нього бджоли летять повільніше", "bees fly slower against it" } },

            // Sides
            { "owner.0", new[] { "Нічий", "Neutral" } },
            { "owner.1", new[] { "Бджоли", "Bees" } },
            { "owner.2", new[] { "Шершні", "Hornets" } },
            { "owner.3", new[] { "Оси", "Wasps" } },

            // Flower bed labels
            { "flower.depleted", new[] { "відцвіла", "faded" } },
            { "flower.gain", new[] { "+{0} меду", "+{0} honey" } },
            { "flower.gainLeft", new[] { "+{0} меду ({1})", "+{0} honey ({1})" } },

            // Messages
            { "msg.rainStart", new[] { "Почався дощ: бджоли не вилітають із вуликів", "Rain has started: bees stay in their hives" } },
            { "msg.windStart", new[] {
                "Здійнявся вітер: за вітром бджоли летять швидше, проти — повільніше",
                "The wind has risen: bees fly faster downwind and slower upwind" } },
            { "msg.rainEnd", new[] { "Дощ ущух, бджоли знову літають", "The rain has stopped, bees are flying again" } },
            { "msg.windEnd", new[] { "Вітер стих", "The wind has died down" } },
            { "msg.hiveCaptured", new[] { "Вулик захоплено!", "Hive captured!" } },
            { "msg.guardCaptured", new[] { "Вартове гніздо тепер ваше!", "The guard nest is yours now!" } },
            { "msg.hiveLost", new[] { "Ваш вулик втрачено!", "You lost a hive!" } },
            { "msg.flowerDepleted", new[] { "Клумба відцвіла", "A flower bed has faded" } },
            { "msg.blocked", new[] { "Шлях перекрито: на ньому каміння або інший вузол", "The route is blocked by rocks or another node" } },
            { "msg.flowerFaded", new[] { "Ця клумба відцвіла", "This flower bed has faded" } },
            { "msg.maxLevel", new[] { "Вулик уже найвищого рівня", "The hive is already at the top level" } },
            { "msg.maxRoutes", new[] { "Досягнуто максимальної кількості шляхів для цього вулика", "This hive already has as many routes as it can hold" } },
            { "msg.needHoney", new[] { "Потрібно {0} меду", "{0} honey needed" } },
        };
    }
}
