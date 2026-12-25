Forked and updated version of the PF Ledger Module.


# PF Ledger

A Foundry VTT module for **Pathfinder 1e** that adds a persistent, auditable transaction log to character currency sheets, with automatic tracking for merchant and player-to-player transactions.

## Features

- **Character Sheet Integration:** Adds a book/ledger icon next to the **Currency** header on the character sheet to open that character's ledger directly.

![Currency Header](assets/Ledger Photo 1.png)

- **Paginated Transaction Log:** Displays each entry with standard currency deltas (`PP`, `GP`, `SP`, `CP`), a recalculated **New Total** row, the acting **Character**, and the **User** who performed the action.

![Player Ledger Window](Ledger Photo 2.png)

- **Manual Notes & Cleanup:** Includes a **Reason** input field along with **Add Entry** and **Delete Entry** buttons to document manual coin changes or remove mistaken entries.
- **Automatic Commerce Logging:** Compatible with both **Item Piles** and **PF1 Loot Sheet**. Any buying, selling, or trading involving standard currency—whether between players or through an NPC using Loot Sheet—is logged automatically.
- **Standard Currency Only:** Tracks standard `PP`/`GP`/`SP`/`CP` deltas. Weightless Currency is excluded, as it cannot be used for buying or selling in the Pathfinder 1e system. *(Legacy entries may still display historical `WL:` columns.)*
- **GM Ledger Hub:** GMs can access a dedicated **GM Ledger** window (via **Open Ledgers...** in the module's Pathfinder 1e panel) with character tabs across the roster to audit every player's ledger in one place, alongside **Changelog**, **Documentation**, and **Troubleshooter** tools.

### Module Panel
![Open Ledgers Button](assets/Ledger Photo 3.png)

### GM Ledger Hub
![GM Ledger](assets/GM ledger.png)



## Compatibility

- **System:** Pathfinder 1e (Foundry VTT) 11-12
- **Supported Integrations:**
  - Item Piles
  - PF1 Loot Sheet
```[cite: 1, 2, 3, 4]
