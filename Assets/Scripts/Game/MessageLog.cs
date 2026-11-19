using System.Collections.Generic;

namespace SwarmWar.Game
{
    /// <summary>Short messages at the bottom of the screen ("Hive captured!") that disappear on their own after a few seconds.</summary>
    internal class MessageLog
    {
        private const int MaxMessages = 3;

        private struct Message
        {
            public string Text;
            public float TimeLeft;
        }

        private readonly List<Message> messages = new List<Message>();

        public int Count => messages.Count;

        /// <summary>Message text; the newest has index 0.</summary>
        public string this[int index] => messages[index].Text;

        public void Show(string text, float seconds)
        {
            messages.Insert(0, new Message { Text = text, TimeLeft = seconds });
            if (messages.Count > MaxMessages) messages.RemoveAt(MaxMessages);
        }

        public void Clear()
        {
            messages.Clear();
        }

        public void Tick(float deltaTime)
        {
            for (int i = messages.Count - 1; i >= 0; i--)
            {
                Message message = messages[i];
                message.TimeLeft -= deltaTime;
                if (message.TimeLeft <= 0) messages.RemoveAt(i);
                else messages[i] = message;
            }
        }
    }
}
