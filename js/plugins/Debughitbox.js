(function() {
    let debugHitboxes = false;
    const hitboxSprites = [];

    // H-Taste toggle
    document.addEventListener("keydown", function(event){
        if(event.key.toLowerCase() === "h") {
            debugHitboxes = !debugHitboxes;
            hitboxSprites.forEach(s => s.visible = debugHitboxes);
        }
    });

    const _Scene_Map_start = Scene_Map.prototype.start;
    Scene_Map.prototype.start = function() {
        _Scene_Map_start.call(this);

        const spriteset = this._spriteset;
        if(!spriteset) return;

        $gameMap.events().forEach(ev => {
            const page = ev.page();
            if(!page) return;

            // suche nach [resize] Kommentar
            let resizeLine = null;
            for(const cmd of page.list) {
                if(cmd.code === 108 || cmd.code === 408) {
                    const line = String(cmd.parameters[0] || "");
                    if(line.toLowerCase().includes("[resize]")) {
                        resizeLine = line;
                        break;
                    }
                }
            }

            if(resizeLine) {
                const params = {width:1, height:1};
                const rest = resizeLine.replace(/\[resize\]/i,'').trim();
                rest.split(/\s+/).forEach(pair=>{
                    const [k,v] = pair.split('=');
                    if(k && v) params[k.toLowerCase()] = Number(v);
                });

                const g = new PIXI.Graphics();
                g.lineStyle(2, 0xff0000); // sichtbare rote Linie
                g.drawRect(0,0, params.width*48, params.height*48);
                g.visible = debugHitboxes;
                spriteset.addChild(g);

                hitboxSprites.push({sprite:g,event:ev,width:params.width,height:params.height});
            }
        });
    };

    const _Scene_Map_update = Scene_Map.prototype.update;
    Scene_Map.prototype.update = function() {
        _Scene_Map_update.call(this);

        // Hitbox-Position aktualisieren
        hitboxSprites.forEach(h=>{
            h.sprite.x = h.event.screenX() - (h.width*48)/2;
            h.sprite.y = h.event.screenY() - (h.height*48)/2;
        });
    };
})();