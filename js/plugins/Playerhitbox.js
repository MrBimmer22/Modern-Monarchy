/*:
 * @plugindesc Allows changing the player collider size with a plugin command.
 * @author ChatGPT
 *
 * @command ChangePlayerCollider
 * @text Change Player Collider
 * @desc Changes the radius of the player collider (circle shape).
 *
 * @arg radius
 * @type number
 * @min 1
 * @desc Radius of the new collider in pixels
 * @default 18
 */

(() => {
    const pluginName = "PlayerColliderControl";

    PluginManager.registerCommand(pluginName, "ChangePlayerCollider", args => {
        const radius = Number(args.radius || 18);

        // Neuen Collider für den Spieler erstellen
        if (typeof Circle !== "undefined") {
            $gamePlayer._collider = new Circle($gamePlayer.x, $gamePlayer.y, radius, -1);
            console.log(`Player collider changed: radius = ${radius}`);
        } else {
            console.warn("Circle class not found – is the collision plugin loaded?");
        }
    });
})();