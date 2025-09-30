/*:
 * @plugindesc Fadenkreuzmodus mit Projektilen und zerstörbaren Events (MV) + ESC-Indikator (Maussteuerung, Sensitivity & Rechtsklick-Block)
 * @help
 * Event-Kommentare (erste Seite) zur Konfiguration:
 *   [CUT] sound=Slash1 erase=true animation=1 switch=1 wait=60
 *   [NOSHOOT] "Text" verhindert Schuss und Sound, zeigt Text (optional: Text in Anführungszeichen)
 *   [IGNORE] Projektil ignoriert dieses Event (fliegt durch)
 *   [BLOCK] verhindert Aktivierung des Fadenkreuzes während dieses Events (und schmeißt Spieler aus dem Modus)
 */

(function() {
    // 🔹 Globale Variablen
    window.crosshairActive = false;
    let crosshairSprite = null;
    let crossX = 0;
    let crossY = 0;
    let lastShotTime = 0;
    let canShoot = true;

    let savedPlayerSpeed = null;
    let savedFollowerSpeeds = null;

    let mouseSensitivity = 0.3;
    let noshootActive = false; // NOSHOOT-Flag

    SoundManager.playCursor = function() {};
    SoundManager.playOk     = function() {};
    SoundManager.playCancel = function() {};

    Input.keyMapper[69] = 'escape';
    delete Input.keyMapper[27];
    Input.keyMapper[70] = "ok";

    const cuttableEvents = {};
    const hitboxEvents = {};
    const blockEvents = {}; 
    const activeBlockInterpreters = {}; 
    const noshootEvents = {}; 

    document.body.style.cursor = 'none';

    // ======================================================
    // Hook Game_Interpreter.setup / clear für [BLOCK]
    // ======================================================
    (function() {
        const _Game_Interpreter_setup = Game_Interpreter.prototype.setup;
        Game_Interpreter.prototype.setup = function(list, eventId) {
            _Game_Interpreter_setup.call(this, list, eventId);
            if (eventId && blockEvents[eventId]) {
                activeBlockInterpreters[eventId] = true;
                if (window.crosshairActive) {
                    try { deactivateCrosshair(); } catch (e) {}
                    try { window.crosshairActive = false; } catch (e) {}
                    try { crosshairActive = false; } catch (e) {}
                }
            }
        };

        const _Game_Interpreter_clear = Game_Interpreter.prototype.clear;
        Game_Interpreter.prototype.clear = function() {
            const eid = this._eventId;
            _Game_Interpreter_clear.call(this);
            if (eid && activeBlockInterpreters[eid]) {
                delete activeBlockInterpreters[eid];
            }
        };
    })();

    // 🔹 Events setup (CUT, RESIZE, BLOCK, NOSHOOT)
    const _Game_Map_setupEvents = Game_Map.prototype.setupEvents;
    Game_Map.prototype.setupEvents = function() {
        _Game_Map_setupEvents.call(this);

        for (const k in cuttableEvents) delete cuttableEvents[k];
        for (const k in hitboxEvents) delete hitboxEvents[k];
        for (const k in blockEvents) delete blockEvents[k];
        for (const k in activeBlockInterpreters) delete activeBlockInterpreters[k];
        for (const k in noshootEvents) delete noshootEvents[k];

        this.events().forEach(ev => {
            const page = ev.event().pages[0];
            if (!page || !page.list) return;

            let cutLine = null;
            let resizeLine = null;
            let blockLine = null;

            for (const cmd of page.list) {
                if (cmd.code === 108 || cmd.code === 408) {
                    const line = String(cmd.parameters[0] || "");
                    const m = line.match(/\[NOSHOOT\](?:\s*"([^"]*)")?/i);
                    if (m) {
                        noshootEvents[ev.eventId()] = (typeof m[1] === 'string') ? m[1] : null;
                    }
                    if (line.indexOf('[CUT]') !== -1) cutLine = line;
                    if (line.indexOf('[RESIZE]') !== -1) resizeLine = line;
                    if (line.indexOf('[BLOCK]') !== -1) blockLine = line;
                }
            }

            if (cutLine) {
                const params = {};
                const rest = cutLine.replace(/\[CUT\]/i, '').trim();
                rest.split(/\s+/).forEach(pair => {
                    const [k, v] = pair.split('=');
                    if (!k || v === undefined) return;
                    params[k.toLowerCase()] = v;
                });
                cuttableEvents[ev.eventId()] = params;
            }

            if (resizeLine) {
                const params = {};
                const rest = resizeLine.replace(/\[RESIZE\]/i, '').trim();
                rest.split(/\s+/).forEach(pair => {
                    const [k, v] = pair.split('=');
                    if (!k || v === undefined) return;
                    params[k.toLowerCase()] = Number(v);
                });
                hitboxEvents[ev.eventId()] = params;
            }

            if (blockLine) {
                blockEvents[ev.eventId()] = true;
            }
        });
    };

    function isBlockActive() {
        for (const id in activeBlockInterpreters) {
            if (activeBlockInterpreters[id]) return true;
        }
        if ($gameMap && $gameMap.events) {
            const events = $gameMap.events();
            for (let e of events) {
                if (blockEvents[e.eventId()] && e._starting) return true;
            }
        }
        return false;
    }

    function freezeFollowers() {
        if ($gamePlayer) {
            savedPlayerSpeed = $gamePlayer._moveSpeed;
            $gamePlayer._moveSpeed = 0;
            $gamePlayer._through = false;
        }
        const list = $gamePlayer.followers()._data || [];
        savedFollowerSpeeds = [];
        for (let i = 0; i < list.length; i++) {
            const f = list[i];
            if (!f) { savedFollowerSpeeds[i] = null; continue; }
            savedFollowerSpeeds[i] = f._moveSpeed;
            f._moveSpeed = 0;
            f._through = false;
        }
    }

    function restoreFollowers() {
        if ($gamePlayer && savedPlayerSpeed !== null) {
            $gamePlayer._moveSpeed = savedPlayerSpeed;
            savedPlayerSpeed = null;
        }
        const list = $gamePlayer.followers()._data || [];
        if (savedFollowerSpeeds) {
            for (let i = 0; i < list.length; i++) {
                const f = list[i];
                if (!f) continue;
                if (savedFollowerSpeeds[i] !== undefined && savedFollowerSpeeds[i] !== null) {
                    f._moveSpeed = savedFollowerSpeeds[i];
                }
            }
        }
        savedFollowerSpeeds = null;
    }

    // 🔹 Rechtsklick + Schussprüfung
    document.addEventListener("mousedown", function(event) {
        if (!(SceneManager._scene instanceof Scene_Map)) {
            if (event.button === 2) { event.preventDefault(); event.stopImmediatePropagation(); }
            return;
        }

        if (event.button === 2) {
            event.preventDefault();
            event.stopImmediatePropagation();
            if (isBlockActive() || noshootActive) return;

            if ($gameParty.leader() && $gameParty.leader().actorId() === 1) {
                crosshairActive = !crosshairActive;
                crosshairActive ? activateCrosshair() : deactivateCrosshair();
            }
            return;
        }

        if (event.button === 0 && crosshairActive && canShoot) {
            event.preventDefault();
            event.stopImmediatePropagation();
            if ($gameParty.leader() && $gameParty.leader().actorId() === 1) {
                const events = $gameMap.events();
                let noshootFound = false;
                for (let e of events) {
                    const hb = hitboxEvents[e.eventId()] || { width: 16, height: 16 };
                    if (Math.abs(crossX - e.screenX()) < (hb.width || 16) &&
                        Math.abs(crossY - e.screenY()) < (hb.height || 16)) {
                        if (Object.prototype.hasOwnProperty.call(noshootEvents, e.eventId())) {
                            const msg = noshootEvents[e.eventId()];
                            if (msg && msg.length > 0) {
                                $gameMessage.add(msg);
                            } else {
                                $gameMessage.add("Du kannst hier nicht schießen!");
                            }
                            noshootActive = true;
                            try { deactivateCrosshair(); } catch (err) {}
                            try { window.crosshairActive = false; } catch (err) {}
                            try { crosshairActive = false; } catch (err) {}
                            noshootFound = true;
                            break;
                        }
                    }
                }
                if (!noshootFound) {
                    shootProjectile();
                    canShoot = false;
                }
            }
            return;
        }
    });

    document.addEventListener("mouseup", function(event) {
        if (event.button === 0) canShoot = true;
    });

    document.addEventListener("mousemove", function(event) {
        if (!crosshairActive || !crosshairSprite) return;
        const canvas = Graphics._canvas;
        if (!canvas) return;

        if (document.pointerLockElement === canvas) {
            crossX += (event.movementX || 0) * mouseSensitivity;
            crossY += (event.movementY || 0) * mouseSensitivity;
        } else {
            const rect = canvas.getBoundingClientRect();
            const mx = event.clientX - rect.left;
            const my = event.clientY - rect.top;
            crossX += (mx - crossX) * mouseSensitivity;
            crossY += (my - crossY) * mouseSensitivity;
        }

        updateCrosshairPosition();
    });

    document.addEventListener("contextmenu", function(event) {
        event.preventDefault();
        event.stopImmediatePropagation();
    });

    function activateCrosshair() {
        crossX = $gamePlayer.screenX();
        crossY = $gamePlayer.screenY();

        if (!crosshairSprite) {
            crosshairSprite = new Sprite(ImageManager.loadPicture("Crosshair"));
            crosshairSprite.anchor.set(0.5,0.5);
            crosshairSprite.scale.set(0.3,0.3);
        }

        if (SceneManager._scene && SceneManager._scene._spriteset &&
            !SceneManager._scene._spriteset.children.includes(crosshairSprite)) {
            SceneManager._scene._spriteset.addChild(crosshairSprite);
        }

        crosshairSprite.visible = true;
        updateCrosshairPosition();
        freezeFollowers();
        stopPlayerAndFollowers();

        const canvas = Graphics._canvas;
        if (canvas && canvas.requestPointerLock) {
            try { canvas.requestPointerLock(); } catch (e) { }
        }
    }

    function deactivateCrosshair() {
        if (crosshairSprite) crosshairSprite.visible = false;
        restoreFollowers();

        if (document.exitPointerLock) {
            try { document.exitPointerLock(); } catch (e) { }
        }
        try { window.crosshairActive = false; } catch (e) {}
        try { crosshairActive = false; } catch (e) {}
    }

    function updateCrosshairPosition() {
        if (crosshairSprite) {
            crosshairSprite.x = crossX;
            crosshairSprite.y = crossY;
        }
    }

    const _Game_Player_canMove = Game_Player.prototype.canMove;
    Game_Player.prototype.canMove = function() {
        if (crosshairActive) return false;
        return _Game_Player_canMove.call(this);
    };

    function shootProjectile() {
        const scene = SceneManager._scene;
        if (!scene || !scene._spriteset) return;

        const now = Date.now();
        if (now - lastShotTime < 700) return;
        lastShotTime = now;

        AudioManager.playSe({name: "schalldämpfer", pan: 0, pitch: 100, volume: 90});

        const playerX = $gamePlayer.screenX();
        const playerY = $gamePlayer.screenY() - 20;
        const targetX = crossX;
        const targetY = crossY;

        const dxA = targetX - playerX;
        const dyA = targetY - playerY;
        const angle = Math.atan2(dyA, dxA);
        const sector = Math.round(((angle + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 4)) % 8;
        const sectorToIndex = [6, 5, 0, 1, 2, 3, 4, 7];
        const dirIndex = sectorToIndex[sector];

        // ShootAnim
        try {
            const bmp = ImageManager.loadCharacter("Spionschießen");
            const shootSprite = new Sprite(bmp);
            shootSprite.anchor.set(0.5, 1.0);
            shootSprite.setFrame(0, dirIndex * 48, 48, 48);

            let baseX = playerX;
            let baseY = playerY;
            const charSprites = (scene._spriteset && scene._spriteset._characterSprites) ? scene._spriteset._characterSprites : null;
            if (charSprites) {
                for (let sp of charSprites) {
                    if (!sp) continue;
                    if (sp._character === $gamePlayer) {
                        baseX = sp.x;
                        baseY = sp.y;
                        break;
                    }
                }
            }
            shootSprite.x = baseX;
            shootSprite.y = baseY;
            scene._spriteset.addChild(shootSprite);

            setTimeout(() => {
                if (shootSprite.parent) scene._spriteset.removeChild(shootSprite);
            }, 200);
        } catch (e) {}

        // Bullet
        const bullet = new Sprite(ImageManager.loadPicture("Bullet"));
        bullet.anchor.set(0.5, 0.5);
        bullet.x = playerX;
        bullet.y = playerY;
        bullet.scale.set(0.5, 0.5);
        scene._spriteset.addChild(bullet);

        const bulletSpeed = 15;

        bullet.update = function() {
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.sqrt(dx*dx + dy*dy);

    if (dist < bulletSpeed) {
        // Region-Sound beim Treffer
        const regionId = $gameMap.regionId($gameMap.canvasToMapX(this.x), $gameMap.canvasToMapY(this.y));
        switch(regionId) {
            case 1: AudioManager.playSe({name:"WoodHit", pan:0, pitch:100, volume:90}); break;
            case 2: AudioManager.playSe({name:"StoneHit", pan:0, pitch:100, volume:90}); break;
            case 3: AudioManager.playSe({name:"Splash", pan:0, pitch:100, volume:90}); break;
        }

        showImpactEffect(this.x, this.y);
        if (this.parent) scene._spriteset.removeChild(this);
        return;
    }

    this.x += (dx / dist) * bulletSpeed;
    this.y += (dy / dist) * bulletSpeed;

    const events = $gameMap.events();
    for (let e of events) {
        const hb = hitboxEvents[e.eventId()] || { width: 16, height: 16 };
        if (Math.abs(this.x - e.screenX()) < (hb.width || 16) &&
            Math.abs(this.y - e.screenY()) < (hb.height || 16)) {

            const page = e.page();
            let ignore = false;
            if (page && page.list) {
                for (const cmd of page.list) {
                    if ((cmd.code === 108 || cmd.code === 408) &&
                        String(cmd.parameters[0] || "").toLowerCase().includes("[ignore]")) {
                        ignore = true;
                        break;
                    }
                }
            }
            if (ignore) continue;

            if (Object.prototype.hasOwnProperty.call(noshootEvents, e.eventId())) {
                const msg = noshootEvents[e.eventId()];
                if (msg && msg.length > 0) $gameMessage.add(msg);
                else $gameMessage.add("Du kannst hier nicht schießen!");
                noshootActive = true;
                try { deactivateCrosshair(); } catch (err) {}
                try { window.crosshairActive = false; } catch (err) {}
                try { crosshairActive = false; } catch (err) {}
                if (this.parent) scene._spriteset.removeChild(this);
                break;
            }

            // 🔹 Prüfen, ob ein [CUT] Event getroffen wurde
            const cutOccurred = handleProjectileHitEvent(e);
            if (!cutOccurred) {
                // Nur Crack-Effekt und Region-Sound, wenn kein CUT
                const regionId = $gameMap.regionId($gameMap.canvasToMapX(this.x), $gameMap.canvasToMapY(this.y));
                switch(regionId) {
                    case 1: AudioManager.playSe({name:"WoodHit", pan:0, pitch:100, volume:90}); break;
                    case 2: AudioManager.playSe({name:"StoneHit", pan:0, pitch:100, volume:90}); break;
                    case 3: AudioManager.playSe({name:"Splash", pan:0, pitch:100, volume:90}); break;
                }
                showImpactEffect(this.x, this.y);
            }

            if (this.parent) scene._spriteset.removeChild(this);
            break;
        }
    }
};

        const _update = scene.update;
        scene.update = function() {
            _update.call(this);
            if (bullet.parent) bullet.update();
        };
    }

    function stopPlayerAndFollowers() {
        const player = $gamePlayer;
        if (!player) return;
        player._realX = player.x;
        player._realY = player.y;
        player._stopCount = 0;
        player.setDirection(0);
        const followers = player.followers()._data || [];
        for (let f of followers) {
            if (!f) continue;
            f._realX = f.x;
            f._realY = f.y;
            f._stopCount = 0;
            f.setDirection(0);
        }
    }

    function handleProjectileHitEvent(event) {
    const page = event.page();
    if (!page || !page.list) return false; // <-- Rückgabewert

    // Prüfen, ob [IGNORE] gesetzt ist
    let ignoreEvent = false;
    for (const cmd of page.list) {
        if ((cmd.code === 108 || cmd.code === 408) &&
            String(cmd.parameters[0] || "").toLowerCase().includes("[ignore]")) {
            ignoreEvent = true;
            break;
        }
    }
    if (ignoreEvent) return false;

    // Prüfen, ob [CUT] vorhanden ist
    let hasCut = false;
    for (const cmd of page.list) {
        if ((cmd.code === 108 || cmd.code === 408) &&
            String(cmd.parameters[0] || "").includes("[CUT]")) {
            hasCut = true;
            break;
        }
    }
    if (!hasCut) return false;

    const cfg = cuttableEvents[event.eventId()];
    if (!cfg) return false;

    // Effekte ausführen
    if (cfg.sound) AudioManager.playSe({name: cfg.sound, pan:0, pitch:100, volume:90});
    if (cfg.animation) event.requestAnimation(Number(cfg.animation));
    if (cfg.erase === 'true') $gameMap.eraseEvent(event.eventId());
    if (cfg.invisible === 'true') event.setOpacity(0);
    if (cfg.switch) {
        const switchId = Number(cfg.switch);
        const waitFrames = Number(cfg.wait || 0);
        if (!isNaN(switchId)) {
            if (waitFrames > 0) setTimeout(() => $gameSwitches.setValue(switchId, true), waitFrames*1000/60);
            else $gameSwitches.setValue(switchId, true);
        }
    }

    return true; // <-- CUT ausgeführt
}

    const _Scene_Map_start = Scene_Map.prototype.start;
    Scene_Map.prototype.start = function() {
        _Scene_Map_start.call(this);
        if (window.crosshairActive && crosshairSprite) {
            if (!this._spriteset.children.includes(crosshairSprite)) {
                this._spriteset.addChild(crosshairSprite);
                crosshairSprite.visible = true;
                updateCrosshairPosition();
            }
            freezeFollowers();
        }
    };

    const _Scene_Map_callMenu = Scene_Map.prototype.callMenu;
    Scene_Map.prototype.callMenu = function() {
        const BACKPACK_ID = 1;
        if (!$gameParty.hasItem($dataItems[BACKPACK_ID])) return;
        if (crosshairActive) deactivateCrosshair();
        _Scene_Map_callMenu.call(this);
    };

    const _Input_isPressed = Input.isPressed;
    Input.isPressed = function(keyName) {
        if (keyName === 'control') return false;
        return _Input_isPressed.call(this, keyName);
    };
    Game_Player.prototype.isDashButtonPressed = function() { return false; };
    Game_Map.prototype.isDashDisabled = function() { return true; };

    let escPressedTime = null;
    let escSprite = null;
    const ESC_KEYCODE = 27;

    document.addEventListener("keydown", function(event) {
        if (event.keyCode === ESC_KEYCODE && escPressedTime === null) {
            escPressedTime = Date.now();
            if (!escSprite) {
                escSprite = new Sprite(ImageManager.loadPicture("ExitIcon"));
                escSprite.anchor.set(0,0);
                escSprite.x = 10;
                escSprite.y = 10;
                escSprite.scale.set(0.5,0.5);
            }
            if (SceneManager._scene && SceneManager._scene._spriteset &&
                !SceneManager._scene._spriteset.children.includes(escSprite)) {
                SceneManager._scene._spriteset.addChild(escSprite);
            }
            if (escSprite) escSprite.visible = true;
        }
    });

    document.addEventListener("keyup", function(event) {
        if (event.keyCode === ESC_KEYCODE) {
            escPressedTime = null;
            if (escSprite) escSprite.visible = false;
        }
    });

    const _Scene_Map_update = Scene_Map.prototype.update;
    Scene_Map.prototype.update = function() {
        _Scene_Map_update.call(this);

        if (noshootActive && !$gameMessage.isBusy()) noshootActive = false;

        if (escPressedTime !== null && Date.now() - escPressedTime >= 500) {
            SceneManager.exit();
        }

        if (crosshairActive && isBlockActive()) {
            try { deactivateCrosshair(); } catch (e) {}
            try { window.crosshairActive = false; } catch (e) {}
            try { crosshairActive = false; } catch (e) {}
        }
    };

    // 🔹 Riss-Effekt, bleibt an Map-Position gebunden
function showImpactEffect(x, y) {
    const scene = SceneManager._scene;
    if (!scene || !scene._spriteset) return;

    // Map-Koordinaten berechnen
    const mapX = $gameMap.canvasToMapX(x);
    const mapY = $gameMap.canvasToMapY(y);

    // Dummy-Charakter anlegen
    const crackChar = new Game_CharacterBase();
    crackChar._realX = mapX;
    crackChar._realY = mapY;
    crackChar._x = mapX;
    crackChar._y = mapY;

    // Sprite für den Crack erstellen
    const crackSprite = new Sprite(ImageManager.loadPicture("Crack"));
    crackSprite.anchor.set(0.5, 0.5);
    crackSprite.opacity = 255;

    // Sprite mit Map-Position verbinden
    crackSprite.update = function() {
        this.x = crackChar.screenX();
        this.y = crackChar.screenY();
    };

    scene._spriteset.addChild(crackSprite);

    // Sichtbarkeit + Fade-Out
    const duration = 60; // Frames Fade-Out
    let timer = 180;     // Frames sichtbar bleiben (~3 Sekunden)

    const _updateScene = scene.update;
    scene.update = function() {
        _updateScene.call(this);

        if (crackSprite.parent) {
            crackSprite.update();
            if (timer > 0) {
                timer--;
            } else if (crackSprite.opacity > 0) {
                crackSprite.opacity -= 255 / duration;
                if (crackSprite.opacity <= 0 && crackSprite.parent) {
                    crackSprite.parent.removeChild(crackSprite);
                }
            }
        }
    };
}

})();