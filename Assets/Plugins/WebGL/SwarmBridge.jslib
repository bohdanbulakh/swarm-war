// Messages from the game to the site around it (web/src/services/bridge.js), which owns the connection to the server.
mergeInto(LibraryManager.library, {
  SwarmBridge_Post: function (json) {
    if (window.parent === window) return;
    var message = JSON.parse(UTF8ToString(json));
    message.source = "swarm-game";
    window.parent.postMessage(message, window.location.origin);
  },
});
