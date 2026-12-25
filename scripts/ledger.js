console.log('Ledger ! Im running!');

Handlebars.registerHelper('add', (a, b) => a + b);

// Main class
class Ledger {
    static ID = 'PFLedger';
    static FLAGS = { LEDGERS: 'ledgers' };

    static TEMPLATES = { LEDGERLIST: `modules/${this.ID}/templates/ledger.hbs` };

    static log(force, ...args) {
        const shouldLog = force || game.modules.get('_dev-mode')?.api?.getPackageDebugValue(this.ID);

        if (shouldLog) {
            console.log(this.ID, '|', ...args);
        }
    }
}

// Data class
class LedgerData {

    // Get all ledgers in the game
    static get allLegers() {}

    // Get ledger for a given actor
    static getLedgerForActor(actor) {
        return actor.getFlag(Ledger.ID, Ledger.FLAGS.LEDGERS);
    }

    // Creates a new entry for the ledger
    static addLedgerEntry(actor, userId, inCurrency, inAltCurrency, inCurrencyDiff, inAltCurrencyDiff, inLedgerLog) {
        const actorId = actor.id;
        const newLedgerEntry = {
            Log: inLedgerLog,
            currency: inCurrency,
            altCurrency: inAltCurrency,
            currencyDiff: inCurrencyDiff,
            altCurrencyDiff: inAltCurrencyDiff,
            Character: actor.name,
            UserName: game.users.get(userId).name,
            id: foundry.utils.randomID(16),
            ActorId: actorId,
        };
        const newEntries = { [newLedgerEntry.id]: newLedgerEntry };

        return game.actors.get(actorId)?.setFlag(Ledger.ID, Ledger.FLAGS.LEDGERS, newEntries);
    }

    static getActorLedgerLastEntry(actor) {
        const ledgerEntries = this.getLedgerForActor(actor);
        if (ledgerEntries) {
            let actorEntries = new Array();
            for (const ledgerEntry of Object.values(ledgerEntries)) {
                if (ledgerEntry) {
                    if (ledgerEntry.ActorId === actor.id) {
                        actorEntries.push(ledgerEntry);
                    }
                }
            }
            if (actorEntries.length > 0) {
                return actorEntries[actorEntries.length - 1];
            }
        }
        return null;
    }
}

// Useful stuff
class CashConverter {
    static convertCurrencyToCP(currency) {
        let CP = currency.cp;
        CP += currency.sp * 10;
        CP += currency.gp * 100;
        CP += currency.pp * 1000;

        return CP;
    }

    static convertToCP(inCP, inSP, inGP, inPP) {
        let CP = inCP;
        CP += inSP * 10;
        CP += inGP * 100;
        CP += inPP * 1000;

        return CP;
    }

    static currencyCheck(inCurrencyA, inCurrencyB) {
        return inCurrencyA.cp == inCurrencyB.cp &&
            inCurrencyA.sp == inCurrencyB.sp &&
            inCurrencyA.gp == inCurrencyB.gp &&
            inCurrencyA.pp == inCurrencyB.pp;
    }

    static getCurrencyDelta(inCurrencyA, inCurrencyB) {
        const currency = {
            cp: inCurrencyA.cp - inCurrencyB.cp,
            sp: inCurrencyA.sp - inCurrencyB.sp,
            gp: inCurrencyA.gp - inCurrencyB.gp,
            pp: inCurrencyA.pp - inCurrencyB.pp,
        };

        currency.cp = currency.cp ? currency.cp : 0;
        currency.sp = currency.sp ? currency.sp : 0;
        currency.gp = currency.gp ? currency.gp : 0;
        currency.pp = currency.pp ? currency.pp : 0;

        return currency;
    }
}

// Player Ledger Form
const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

class LedgerForm extends HandlebarsApplicationMixin(ApplicationV2) {

    static DEFAULT_OPTIONS = {
        classes: ["pfledger-app"],
        id: "ledger",
        window: { title: "Ledger", resizable: true },
        position: { width: 700, height: 500 },
        actions: {
            prevPage: LedgerForm.prototype._onPrevPage,
            nextPage: LedgerForm.prototype._onNextPage,
            addEntry: LedgerForm.prototype._onAddEntry,
            deleteEntry: LedgerForm.prototype._onDeleteEntry
        }
    };

    static PARTS = {
        form: {
            template: "modules/PFLedger/templates/ledger.hbs",
            scrollable: [".pfledger"]
        }
    };

    constructor(options = {}) {
        super(options);
        this.page = 0;
        this.pageSize = 5;
        this.pageTotal = 1;
    }

    _onRender(context, options) {
        super._onRender?.(context, options);
        const descBox = this.element.querySelector(".pfledger-desc-box");
        if (descBox) {
            descBox.addEventListener("keypress", (event) => {
                if (event.key === "Enter") {
                    event.preventDefault();
                    this._onAddEntry();
                }
            });
        }
    }

    async _onAddEntry() {
        const actor = this.options.actor;
        const descBox = this.element.querySelector(".pfledger-desc-box");
        const reason = descBox?.value ?? "";
        await addLedgerEntry_Ext(actor, reason);
        if (descBox) descBox.value = "";
        await this.render();
    }

    async _onDeleteEntry() {
        const actor = this.options.actor;
        await clearActorLedger(actor);
        await this.render();
    }

    async _onPrevPage(event, target) {
        if (this.page > 0) {
            this.page--;
            await this.render();
        }
    }

    async _onNextPage(event, target) {
        if (this.page < this.pageTotal - 1) {
            this.page++;
            await this.render();
        }
    }

    async _prepareContext(options) {
        const outLedgers = LedgerData.getLedgerForActor(this.options.actor) || {};
        const ledgerReverse = Object.values(outLedgers).reverse();

        this.pageTotal = Math.max(1, Math.ceil(ledgerReverse.length / this.pageSize));
        this.page = Math.clamp(this.page, 0, this.pageTotal - 1);

        const ledgerPages = ledgerReverse.slice(this.page * this.pageSize, (this.page + 1) * this.pageSize);

    return {
        showAddEntry: true,
        showDeleteEntry: game.user.isGM, // Set to false if Delete Entry should ONLY live in GM Ledger
        ledgers: ledgerPages,
        currentPage: this.page,
        pageTotal: this.pageTotal,
        hasPrev: this.page > 0,
        hasNext: this.page < this.pageTotal - 1
        };
    }
}

function addLedgerEntry_Ext(actor, description) {
    if (!actor) {
        console.log('Ledger ! Actor is null, exiting early');
        return;
    }
    const userId = game.user.id;
    const altCurrency = actor.system.altCurrency;
    const currency = actor.system.currency;

    const lastEntry = LedgerData.getActorLedgerLastEntry(actor, userId);
    if (lastEntry === null) {
        console.log('Ledger ! No last entry found, creating new entry');
        return LedgerData.addLedgerEntry(actor, userId, currency, altCurrency, currency, altCurrency, description || "Initial entry.");
    } else {
        if (!CashConverter.currencyCheck(altCurrency, lastEntry.altCurrency) || !CashConverter.currencyCheck(currency, lastEntry.currency)) {
            console.log('Ledger ! Changes detected, adding a new entry!');
            const currencyDiff = CashConverter.getCurrencyDelta(currency, lastEntry.currency);
            const altCurrencyDiff = CashConverter.getCurrencyDelta(altCurrency, lastEntry.altCurrency);
            return LedgerData.addLedgerEntry(actor, userId, currency, altCurrency, currencyDiff, altCurrencyDiff, description);
        }
    }
}

function getActorLedger_Ext(actor) {
    new LedgerForm({ actor }).render(true, { actor });
}

function clearActorLedger(actor) {
    if (!actor) return;
    const lastEntry = LedgerData.getActorLedgerLastEntry(actor);
    if (!lastEntry) return;
    return actor.setFlag(Ledger.ID, Ledger.FLAGS.LEDGERS, { [`-=${lastEntry.id}`]: null });
}

async function deleteEntireLedger(actor) {
    if (!actor) return;
    return actor.unsetFlag(Ledger.ID, Ledger.FLAGS.LEDGERS);
}

function addLedgerButtons(sheet, html, context, options) {
    const actor = sheet.actor ?? context?.actor;
    if (!actor || !actor.isOwner) return;
	
	// Unwrap jQuery (AppV1) or use native HTMLElement (AppV2)
    const root = html instanceof HTMLElement ? html : html?.[0];
    if (!root) return;

    const tab = root.querySelector('.tab.inventory');
    if (!tab) return;

    // Guard against duplicate renders
    if (tab.querySelector('.pfledger-open-icon')) return;
	
	// Match the weighted currency header (with fallback for PF1 sheet variations)
    const currencyHeader =
        tab.querySelector('.currencies ol.currency.weighted h3') ??
        tab.querySelector('.currencies .currency.weighted h3') ??
        tab.querySelector('.currencies h3');
		
	if (!currencyHeader) {
        console.warn('PFLedger | Could not find currency header element in inventory tab.', tab.querySelector('.currencies'));
        return;
    }

    const ledgerIcon = document.createElement('a');
    ledgerIcon.classList.add('pfledger-open-icon');
    ledgerIcon.dataset.tooltip = 'Opens the ledger';
    ledgerIcon.innerHTML = '<i class="fas fa-book"></i>';
	ledgerIcon.style.marginLeft = '6px';

    ledgerIcon.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        getActorLedger_Ext(actor);
    });

    currencyHeader.appendChild(ledgerIcon);
}

Hooks.on('renderActorSheetPF', addLedgerButtons);

// GM Ledger Form
class ledgerFormGM extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
        classes: ["pfledger-app"],
        window: { title: "GM Ledger", resizable: true },
        position: { width: 800, height: 600 },
        actions: {
            changeActor: ledgerFormGM.prototype._onChangeActor,
            prevPage: ledgerFormGM.prototype._onPrevPage,
            nextPage: ledgerFormGM.prototype._onNextPage,
            addEntry: ledgerFormGM.prototype._onAddEntry,
            deleteEntry: ledgerFormGM.prototype._onDeleteEntry,
            clearAll: ledgerFormGM.prototype._onClearAll
        }
    };

    static PARTS = {
        header: { template: "modules/PFLedger/templates/tabs.hbs" },
        content: { template: Ledger.TEMPLATES.LEDGERLIST, scrollable: [".pfledger"] }
    };

    constructor(options = {}) {
        super(options);
        this.currentActorId = null;
        this.page = 0;
    }

    _onRender(context, options) {
        super._onRender?.(context, options);
        const descBox = this.element.querySelector(".pfledger-desc-box");
        if (descBox) {
            descBox.addEventListener("keypress", (event) => {
                if (event.key === "Enter") {
                    event.preventDefault();
                    this._onAddEntry();
                }
            });
        }
    }

    async _onAddEntry() {
        const currentActor = game.actors.get(this.currentActorId);
        if (!currentActor) return;
        const descBox = this.element.querySelector(".pfledger-desc-box");
        const reason = descBox?.value ?? "";
        await addLedgerEntry_Ext(currentActor, reason);
        if (descBox) descBox.value = "";
        await this.render();
    }

    async _onDeleteEntry() {
        const currentActor = game.actors.get(this.currentActorId);
        if (!currentActor) return;
        await clearActorLedger(currentActor);
        await this.render();
    }

    async _onClearAll() { // <-- here
        if (!game.user.isGM) return;

        const currentActor = game.actors.get(this.currentActorId);
        if (!currentActor) return;

        const confirmed = await foundry.applications.api.DialogV2.confirm({
            window: { title: "Delete Entire Ledger" },
            content: `<p>Are you sure you want to permanently delete <strong>all</strong> ledger entries for <strong>${currentActor.name}</strong>? This cannot be undone.</p>`,
            rejectClose: false,
            modal: true
        });

        if (!confirmed) return;

        await deleteEntireLedger(currentActor);
        this.page = 0;
        await this.render();
    }

    async _onChangeActor(event, target) {
        this.currentActorId = target.dataset.actorId;
        this.page = 0;
        await this.render();
    }

    async _onPrevPage() {
        this.page = Math.max(0, this.page - 1);
        await this.render();
    }

    async _onNextPage() {
        this.page++;
        await this.render();
    }

    async _prepareContext(options) {
        const actors = game.actors.filter(a => {
            const isCharacter = a.type === 'character';
            const isOwnedByPlayer = Object.entries(a.ownership).some(([userId, level]) => {
                const user = game.users.get(userId);
                return user && !user.isGM && level === 3;
            });
            return isCharacter && isOwnedByPlayer;
        });

        if (!this.currentActorId || !actors.find(a => a.id === this.currentActorId)) {
            this.currentActorId = actors[0]?.id || null;
        }
        const currentActor = game.actors.get(this.currentActorId);

        const rawLedgers = currentActor ? LedgerData.getLedgerForActor(currentActor) : {};
        const allLedgers = Object.values(rawLedgers || {}).reverse();

        const pageSize = 12;
        const pageTotal = Math.max(1, Math.ceil(allLedgers.length / pageSize));
        this.page = Math.clamp(this.page || 0, 0, pageTotal - 1);

        return {
            isGM: game.user.isGM,
            showAddEntry: false,
            showDeleteEntry: true,
            showClearLedger: game.user.isGM,
            currentActor,
            actors,
            ledgers: allLedgers.slice(this.page * pageSize, (this.page + 1) * pageSize),
            currentPage: this.page,
            pageTotal: pageTotal,
            hasPrev: this.page > 0,
            hasNext: this.page < pageTotal - 1
        };
    }
}

function getGMLedger_Ext() {
    new ledgerFormGM().render(true);
}

function GMLedgerButton(sheet) {
    if (!game.user.isGM) return;

    const openLedgerTooltip = 'Opens the combined player ledgers';
    const ledgerButtonContents = 'Open Ledgers...';

    const pfDetailsTab = document.getElementById("pf1-details");
    if (!pfDetailsTab || pfDetailsTab.querySelector('#PathfinderGMLedgerButton')) return;

    const openGMLedgerButton = document.createElement("button");
    openGMLedgerButton.textContent = ledgerButtonContents;
    openGMLedgerButton.title = openLedgerTooltip;
    openGMLedgerButton.id = "PathfinderGMLedgerButton";
    openGMLedgerButton.addEventListener("click", event => {
        getGMLedger_Ext();
    });
    pfDetailsTab.append(openGMLedgerButton);
}

Hooks.on('changeSidebarTab', GMLedgerButton);

// Item Piles Compatibility
function buyfromMerchant(sellingUuid, buyerUuid, itemPrices, userId, interactionId) {
    if (userId != game.user.id) {
        return;
    } else {
        const merchantBuyer = buyerUuid;
        const buyeritemQuantity = itemPrices["buyerReceive"][0].quantity;
        const buyeritemName = itemPrices['buyerReceive'][0].name;
        const merchantSeller = sellingUuid.name;
        const pilesDescription = `Purchased ${buyeritemName} x${buyeritemQuantity} from ${merchantSeller}`;
        addLedgerEntry_Ext(merchantBuyer, pilesDescription);
    }
}

Hooks.on('item-piles-tradeItems', buyfromMerchant);

function selltoMerchant(sellingUuid, buyerUuid, itemPrices, userId, interactionId) {
    if (userId != game.user.id) {
        return;
    } else {
        const merchantBuyer = buyerUuid.name;
        const buyeritemQuantity = itemPrices["buyerReceive"][0].quantity;
        const buyeritemName = itemPrices['buyerReceive'][0].name;
        const merchantSeller = sellingUuid;
        const pilesDescription = `Sold ${buyeritemName} x${buyeritemQuantity} to ${merchantBuyer}`;
        addLedgerEntry_Ext(merchantSeller, pilesDescription);
    }
}

Hooks.on('item-piles-tradeItems', selltoMerchant);

function testPiles(sourceActor, targetActor) {
    const itemPile = sourceActor.name;
    const currentActor = targetActor;
    const pilesDescription = `Obtained from ${itemPile}`;
    addLedgerEntry_Ext(currentActor, pilesDescription);
}

Hooks.on('item-piles-transferAttributes', testPiles);

function tradePiles(tradeStarter, leftTrader, rightTrader, tradeId, privateTrade) {
    const leftActor = fromUuidSync(leftTrader.actor);
    const rightActor = fromUuidSync(rightTrader.actor);
    const leftTradeDescription = `Trade with ${rightActor.name}`;
    const rightTradeDescription = `Trade with ${leftActor.name}`;
    addLedgerEntry_Ext(leftActor, leftTradeDescription);
    addLedgerEntry_Ext(rightActor, rightTradeDescription);
}

Hooks.on('item-piles-tradeComplete', tradePiles);

// PF1 Loot Sheet Compatibility

function lootSheetTrans({ user, seller, buyer, createdItem, quantity, cost, wlCost }) {
    if (!buyer || !seller || !createdItem) return;

    const itemName = createdItem.name ?? createdItem.system?.name ?? "Unknown Item";
    const qty = Number(quantity) || 1;
    const description = `Purchased ${itemName} x${qty} from ${seller.name}`;
    addLedgerEntry_Ext(buyer, description);
}

Hooks.on("LootSheetNPC.Transaction", lootSheetTrans);

function lootSheetCoins({ user, buyer, type, weightless, amount }) {
    if (!buyer || !amount) return;

    const currencyLabel = weightless ? `${type} (weightless)` : type;
    const description = `Looted ${amount} ${currencyLabel}`;
    addLedgerEntry_Ext(buyer, description);
}

Hooks.on("LootSheetNPC.LootCoins", lootSheetCoins);

function lootSheetDistributeCoins({ user, actor, currency }) {
    if (!actor || !currency) return;

    const parts = Object.entries(currency)
        .filter(([, amt]) => amt > 0)
        .map(([type, amt]) => `${amt} ${type}`);
    if (!parts.length) return;

    const description = `Received split coins: ${parts.join(", ")}`;
    addLedgerEntry_Ext(actor, description);
}

Hooks.on("LootSheetNPC.DistributeCoins", lootSheetDistributeCoins);
