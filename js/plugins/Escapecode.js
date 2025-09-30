/*:
 * @plugindesc Fügt einen Escape Code \WAIT[n] hinzu, um im Nachrichtentext Pausen in Frames einzufügen. (z. B. \WAIT[60] = 1 Sekunde)
 * @author ChatGPT
 *
 * @help
 * Schreibe in deine Nachricht:
 *   \WAIT[60]
 * Das pausiert den Textausgabeprozess für 60 Frames (~1 Sekunde).
 *
 * Hinweise:
 * - 60 Frames = 1 Sekunde (bei Standard 60 FPS).
 * - Du kannst jede Zahl einsetzen: \WAIT[180] = 3 Sekunden.
 * - Funktioniert nur in Nachrichtentexten.
 */

(function() {
    // Wir erweitern die Methode für Escape Codes im Nachrichtentext
    const _Window_Message_processEscapeCharacter = Window_Message.prototype.processEscapeCharacter;
    Window_Message.prototype.processEscapeCharacter = function(code, textState) {
        if (code === 'WAIT') {
            // Zahl auslesen
            const wait = this.obtainEscapeParam(textState);
            if (wait > 0) {
                this._waitCount = wait; // setzt Wartezeit in Frames
            }
            return;
        }
        _Window_Message_processEscapeCharacter.call(this, code, textState);
    };
})();