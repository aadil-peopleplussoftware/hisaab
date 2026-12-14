import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { KhataService } from './services/khata.service';
import {
  KhataEntry,
  KhataEventDetail,
  KhataEventFund,
  KhataEventItem,
  KhataEventSummary,
  KhataParty,
  KhataPartyDetail,
  LiquidityAccount,
  LiquiditySummary
} from './models/khata.model';
import { InrCurrencyPipe } from '../../shared/pipes/inr-currency.pipe';
import { StatCardComponent } from '../../shared/components/stat-card/stat-card.component';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';
import { ThemeService } from '../../core/services/theme.service';

@Component({
  selector: 'app-khata',
  standalone: true,
  imports: [CommonModule, FormsModule, InrCurrencyPipe, StatCardComponent],
  templateUrl: './khata.component.html',
  styleUrl: './khata.component.scss'
})
export class KhataComponent implements OnInit {
  private readonly khataService = inject(KhataService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  readonly themeService = inject(ThemeService);

  loading = signal(false);
  activeTab = signal<'parties' | 'liquidity' | 'events'>('parties');
  alertMessage = signal<string | null>(null);
  alertType = signal<'success' | 'error'>('success');

  // Parties state
  parties = signal<KhataParty[]>([]);
  summary = signal<{
    totalParties: number;
    activeCount: number;
    settledCount: number;
    payableCount: number;
    receivableCount: number;
    totalDenaHai: number;
    totalLenaHai: number;
    netBalance: number;
  } | null>(null);
  searchQuery = signal('');
  partyStatusFilter = signal<'ACTIVE' | 'SETTLED' | 'ALL'>('ACTIVE'); // Default: ACTIVE
  partyFilter = signal<'ALL' | 'Payable' | 'Receivable'>('ALL');
  activePartyDetail = signal<KhataPartyDetail | null>(null);

  // Liquidity state
  liquidityData = signal<LiquiditySummary | null>(null);
  userAdjustment = signal<number>(27800); // Default adjustment matching Image 1 (-27,800)

  // Events state
  events = signal<KhataEventSummary[]>([]);
  selectedEventId = signal<string | null>(null);
  currentEvent = signal<KhataEventDetail | null>(null);

  // Modal controls
  showCreatePartyModal = signal(false);
  editingPartyId = signal<string | null>(null);

  showAddAccountModal = signal(false);
  editingAccountId = signal<string | null>(null);

  showAddItemModal = signal(false);
  editingItemId = signal<string | null>(null);

  showAddFundModal = signal(false);
  editingFundId = signal<string | null>(null);

  showCreateEventModal = signal(false);
  editingEventId = signal<string | null>(null);

  // Party form model
  newPartyName = '';
  newPartyPhone = '';
  newPartyType: 'Payable' | 'Receivable' = 'Payable';
  newPartyCategory = 'Family';
  newPartyInitialAmount: number | null = null;
  newPartyNotes = '';

  // Entry form in drawer
  entryFormType = signal<'IN' | 'OUT' | null>(null);
  editingEntryId = signal<string | null>(null);
  newEntryAmount: number | null = null;
  newEntryCategory = 'General';
  newEntryRemark = '';

  // Account form model
  newAccountName = '';
  newAccountType = 'Bank';
  newAccountBalance: number | null = null;
  newAccountNotes = '';

  // Event Item form model
  eventItemType = 'Shopping';
  newItemDesc = '';
  newItemAmount: number | null = null;
  newItemBeneficiary = '';

  // Event Fund form model
  newFundContributor = '';
  newFundAmount: number | null = null;

  // Event form model
  newEventTitle = '';
  newEventNotes = '';

  // Filtered by active/settled status and search query (used for counts)
  statusParties = computed(() => {
    let list = this.parties();
    const status = this.partyStatusFilter();
    if (status === 'ACTIVE') {
      list = list.filter(p => !p.isSettled);
    } else if (status === 'SETTLED') {
      list = list.filter(p => p.isSettled);
    }
    const q = this.searchQuery().toLowerCase().trim();
    if (q) {
      list = list.filter(p =>
        p.name.toLowerCase().includes(q) ||
        (p.phone && p.phone.includes(q)) ||
        (p.notes && p.notes.toLowerCase().includes(q))
      );
    }
    return list;
  });

  payableCount = computed(() => {
    return this.statusParties().filter(p => p.type === 'Payable').length;
  });

  receivableCount = computed(() => {
    return this.statusParties().filter(p => p.type === 'Receivable').length;
  });

  filteredParties = computed(() => {
    let list = this.statusParties();
    const filter = this.partyFilter();
    if (filter !== 'ALL') {
      list = list.filter(p => p.type === filter);
    }
    return list;
  });

  ngOnInit(): void {
    this.loadParties();
    this.loadLiquidity();
    this.loadEvents();
  }

  setActiveTab(tab: 'parties' | 'liquidity' | 'events'): void {
    this.activeTab.set(tab);
    if (tab === 'parties') this.loadParties();
    if (tab === 'liquidity') this.loadLiquidity();
    if (tab === 'events') this.loadEvents();
  }

  showAlert(message: string, type: 'success' | 'error' = 'success'): void {
    this.alertMessage.set(message);
    this.alertType.set(type);
    setTimeout(() => {
      this.alertMessage.set(null);
    }, 4500);
  }

  // Parties & Entries CRUD
  loadParties(): void {
    this.loading.set(true);
    this.khataService.getParties().subscribe({
      next: res => {
        this.parties.set(res.parties);
        this.summary.set(res.summary);
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  onSearchChange(val: string): void {
    this.searchQuery.set(val);
  }

  setPartyFilter(filter: 'ALL' | 'Payable' | 'Receivable'): void {
    this.partyFilter.set(filter);
  }

  setPartyStatusFilter(filter: 'ACTIVE' | 'SETTLED' | 'ALL'): void {
    this.partyStatusFilter.set(filter);
  }

  toggleSettleParty(party: KhataParty | KhataPartyDetail, event?: Event): void {
    if (event) event.stopPropagation();
    this.khataService.togglePartySettled(party.id).subscribe({
      next: res => {
        this.showAlert(res.message);
        this.loadParties();
        if (this.activePartyDetail()?.id === party.id) {
          this.openPartyPassbook(party.id);
        }
      },
      error: () => this.showAlert('Failed to update khata status', 'error')
    });
  }

  openNewPartyModal(): void {
    this.editingPartyId.set(null);
    this.newPartyName = '';
    this.newPartyPhone = '';
    this.newPartyType = 'Payable';
    this.newPartyCategory = 'Family';
    this.newPartyInitialAmount = null;
    this.newPartyNotes = '';
    this.showCreatePartyModal.set(true);
  }

  openEditPartyModal(party: KhataParty | KhataPartyDetail): void {
    this.editingPartyId.set(party.id);
    this.newPartyName = party.name;
    this.newPartyPhone = party.phone || '';
    this.newPartyType = party.type;
    this.newPartyCategory = party.category || 'Family';
    this.newPartyNotes = party.notes || '';
    this.showCreatePartyModal.set(true);
  }

  closePartyModal(): void {
    this.showCreatePartyModal.set(false);
    this.editingPartyId.set(null);
  }

  submitPartyForm(): void {
    if (!this.newPartyName.trim()) {
      this.showAlert('Please enter person name.', 'error');
      return;
    }

    const editId = this.editingPartyId();
    if (editId) {
      // UPDATE Party
      this.khataService.updateParty(editId, {
        name: this.newPartyName.trim(),
        phone: this.newPartyPhone.trim(),
        type: this.newPartyType,
        category: this.newPartyCategory,
        notes: this.newPartyNotes
      }).subscribe({
        next: () => {
          this.closePartyModal();
          this.showAlert('Khata updated successfully!');
          this.loadParties();
          if (this.activePartyDetail()?.id === editId) {
            this.openPartyPassbook(editId);
          }
        },
        error: () => this.showAlert('Failed to update khata', 'error')
      });
    } else {
      // CREATE Party
      const initialType = this.newPartyType === 'Receivable' ? 'OUT' : 'IN';
      const initialRemark = this.newPartyType === 'Receivable' ? 'Starting balance / Loan given' : 'Starting balance / Loan taken';
      this.khataService.createParty({
        name: this.newPartyName.trim(),
        phone: this.newPartyPhone.trim(),
        type: this.newPartyType,
        category: this.newPartyCategory,
        notes: this.newPartyNotes,
        initialAmount: this.newPartyInitialAmount ?? undefined,
        initialType,
        initialRemark
      }).subscribe({
        next: () => {
          this.closePartyModal();
          this.showAlert('Khata created successfully!');
          this.loadParties();
        },
        error: () => this.showAlert('Failed to create khata', 'error')
      });
    }
  }

  async deleteParty(party: KhataParty | KhataPartyDetail): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Delete Party Khata',
      message: `Are you sure you want to delete khata for "${party.name}" and all its transaction entries?`,
      confirmLabel: 'Delete Khata'
    });
    if (!ok) return;
    this.khataService.deleteParty(party.id).subscribe({
      next: () => {
        this.showAlert(`Khata for ${party.name} deleted.`);
        if (this.activePartyDetail()?.id === party.id) {
          this.closePartyPassbook();
        }
        this.loadParties();
      },
      error: () => this.showAlert('Failed to delete party khata', 'error')
    });
  }

  openPartyPassbook(partyId: string): void {
    this.khataService.getPartyById(partyId).subscribe({
      next: res => {
        this.activePartyDetail.set(res);
        this.cancelEntryForm();
      },
      error: () => this.showAlert('Could not load party details', 'error')
    });
  }

  closePartyPassbook(): void {
    this.activePartyDetail.set(null);
    this.cancelEntryForm();
    this.loadParties();
  }

  toggleEntryForm(type: 'IN' | 'OUT'): void {
    if (this.entryFormType() === type && !this.editingEntryId()) {
      this.cancelEntryForm();
    } else {
      this.entryFormType.set(type);
      this.editingEntryId.set(null);
      this.newEntryAmount = null;
      this.newEntryRemark = '';
      this.newEntryCategory = type === 'IN' ? 'Fund Received' : 'General';
    }
  }

  openEditEntry(entry: KhataEntry): void {
    this.editingEntryId.set(entry.id);
    this.entryFormType.set(entry.entryType);
    this.newEntryAmount = entry.amount;
    this.newEntryCategory = entry.category || 'General';
    this.newEntryRemark = entry.remark || '';
  }

  cancelEntryForm(): void {
    this.entryFormType.set(null);
    this.editingEntryId.set(null);
    this.newEntryAmount = null;
    this.newEntryRemark = '';
  }

  submitEntry(partyId: string): void {
    const amt = Number(this.newEntryAmount);
    if (!amt || amt <= 0) {
      this.showAlert('Please enter a valid amount.', 'error');
      return;
    }
    const type = this.entryFormType()!;
    const editEntryId = this.editingEntryId();

    if (editEntryId) {
      // UPDATE Entry
      this.khataService.updateEntry(editEntryId, {
        entryType: type,
        amount: amt,
        category: this.newEntryCategory,
        remark: this.newEntryRemark
      }).subscribe({
        next: () => {
          this.showAlert(`Entry updated successfully!`);
          this.cancelEntryForm();
          this.openPartyPassbook(partyId);
          this.loadParties();
        },
        error: () => this.showAlert('Failed to update entry', 'error')
      });
    } else {
      // ADD Entry
      this.khataService.addEntry(partyId, {
        entryType: type,
        amount: amt,
        category: this.newEntryCategory,
        remark: this.newEntryRemark
      }).subscribe({
        next: () => {
          this.showAlert(`${type} entry of ${this.themeService.formatCurrency(amt)} recorded!`);
          this.cancelEntryForm();
          this.openPartyPassbook(partyId);
          this.loadParties();
        },
        error: () => this.showAlert('Failed to record entry', 'error')
      });
    }
  }

  async deleteEntry(entryId: string, partyId: string): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Delete Entry',
      message: 'Are you sure you want to delete this entry?',
      confirmLabel: 'Delete'
    });
    if (!ok) return;
    this.khataService.deleteEntry(entryId).subscribe({
      next: () => {
        this.showAlert('Entry deleted.');
        this.openPartyPassbook(partyId);
        this.loadParties();
      },
      error: () => this.showAlert('Could not delete entry', 'error')
    });
  }

  shareWhatsApp(p: KhataPartyDetail): void {
    const text = `*Hisaab Statement for ${p.name}*\n` +
      `Total Received (IN): ${this.themeService.formatCurrency(p.totalIn)}\n` +
      `Total Paid (OUT): ${this.themeService.formatCurrency(p.totalOut)}\n` +
      `*Pending Balance (${p.type === 'Payable' ? 'Dena Hai' : 'Lena Hai'}): ${this.themeService.formatCurrency(p.netPending)}*\n` +
      `Generated from Hisaab Platform.`;
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  }

  // Liquidity CRUD
  loadLiquidity(): void {
    this.khataService.getLiquidity(this.userAdjustment()).subscribe({
      next: res => this.liquidityData.set(res)
    });
  }

  onAdjustmentChange(val: number): void {
    this.userAdjustment.set(val || 0);
    this.loadLiquidity();
  }

  openAddAccountModal(): void {
    this.editingAccountId.set(null);
    this.newAccountName = '';
    this.newAccountType = 'Bank';
    this.newAccountBalance = null;
    this.newAccountNotes = '';
    this.showAddAccountModal.set(true);
  }

  openEditAccountModal(acc: LiquidityAccount): void {
    this.editingAccountId.set(acc.id);
    this.newAccountName = acc.accountName;
    this.newAccountType = acc.accountType;
    this.newAccountBalance = acc.balance;
    this.newAccountNotes = acc.notes || '';
    this.showAddAccountModal.set(true);
  }

  submitAddAccount(): void {
    if (!this.newAccountName.trim() || this.newAccountBalance == null) {
      this.showAlert('Please enter account name and balance.', 'error');
      return;
    }
    this.khataService.saveLiquidityAccount({
      id: this.editingAccountId() ?? undefined,
      accountName: this.newAccountName.trim(),
      accountType: this.newAccountType,
      balance: Number(this.newAccountBalance),
      notes: this.newAccountNotes
    }).subscribe({
      next: () => {
        this.showAddAccountModal.set(false);
        this.showAlert(this.editingAccountId() ? 'Account updated.' : 'Account saved.');
        this.editingAccountId.set(null);
        this.loadLiquidity();
      },
      error: () => this.showAlert('Failed to save account', 'error')
    });
  }

  async deleteLiquidityAccount(id: string): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Remove Account',
      message: 'Remove this account from liquidity calculation?',
      confirmLabel: 'Remove'
    });
    if (!ok) return;
    this.khataService.deleteLiquidityAccount(id).subscribe({
      next: () => {
        this.showAlert('Account removed.');
        this.loadLiquidity();
      }
    });
  }

  // Events CRUD
  loadEvents(): void {
    this.khataService.getEvents().subscribe({
      next: res => {
        this.events.set(res);
        if (res.length > 0 && !this.selectedEventId()) {
          this.selectEvent(res[0].id);
        }
      }
    });
  }

  selectEvent(id: string): void {
    this.selectedEventId.set(id);
    this.khataService.getEventById(id).subscribe({
      next: res => this.currentEvent.set(res)
    });
  }

  getItemsByType(ev: KhataEventDetail, type: string) {
    return ev.items.filter(i => i.itemType === type);
  }

  openNewEventModal(): void {
    this.editingEventId.set(null);
    this.newEventTitle = '';
    this.newEventNotes = '';
    this.showCreateEventModal.set(true);
  }

  openEditEventModal(ev: KhataEventDetail): void {
    this.editingEventId.set(ev.id);
    this.newEventTitle = ev.title;
    this.newEventNotes = ev.notes || '';
    this.showCreateEventModal.set(true);
  }

  closeEventModal(): void {
    this.showCreateEventModal.set(false);
    this.editingEventId.set(null);
  }

  submitEventForm(): void {
    if (!this.newEventTitle.trim()) {
      this.showAlert('Please enter trip/event title.', 'error');
      return;
    }
    const editId = this.editingEventId();
    if (editId) {
      this.khataService.updateEvent(editId, {
        title: this.newEventTitle.trim(),
        notes: this.newEventNotes
      }).subscribe({
        next: () => {
          this.closeEventModal();
          this.showAlert('Trip updated successfully.');
          this.loadEvents();
          this.selectEvent(editId);
        }
      });
    } else {
      this.khataService.createEvent({
        title: this.newEventTitle.trim(),
        notes: this.newEventNotes
      }).subscribe({
        next: res => {
          this.closeEventModal();
          this.showAlert('Trip created successfully.');
          this.loadEvents();
          this.selectEvent(res.id);
        }
      });
    }
  }

  async deleteCurrentEvent(): Promise<void> {
    const evId = this.selectedEventId();
    if (!evId) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Delete Trip / Event',
      message: 'Are you sure you want to delete this entire trip/event project and all its expenses?',
      confirmLabel: 'Delete Project'
    });
    if (!ok) return;
    this.khataService.deleteEvent(evId).subscribe({
      next: () => {
        this.showAlert('Trip project deleted.');
        this.selectedEventId.set(null);
        this.currentEvent.set(null);
        this.loadEvents();
      }
    });
  }

  // Items CRUD
  openAddItemModal(type: string): void {
    this.editingItemId.set(null);
    this.eventItemType = type;
    this.newItemDesc = '';
    this.newItemAmount = null;
    this.newItemBeneficiary = '';
    this.showAddItemModal.set(true);
  }

  openEditItemModal(item: KhataEventItem): void {
    this.editingItemId.set(item.id);
    this.eventItemType = item.itemType;
    this.newItemDesc = item.description;
    this.newItemAmount = item.amount;
    this.newItemBeneficiary = item.beneficiary || '';
    this.showAddItemModal.set(true);
  }

  submitEventItem(): void {
    const evId = this.selectedEventId();
    if (!evId || !this.newItemDesc.trim() || !this.newItemAmount) {
      this.showAlert('Please enter description and amount.', 'error');
      return;
    }
    const editItemId = this.editingItemId();
    if (editItemId) {
      // UPDATE Item
      this.khataService.updateEventItem(editItemId, {
        itemType: this.eventItemType,
        description: this.newItemDesc.trim(),
        amount: Number(this.newItemAmount),
        beneficiary: this.newItemBeneficiary
      }).subscribe({
        next: () => {
          this.showAddItemModal.set(false);
          this.editingItemId.set(null);
          this.showAlert('Expense item updated.');
          this.selectEvent(evId);
        }
      });
    } else {
      // ADD Item
      this.khataService.addEventItem(evId, {
        itemType: this.eventItemType,
        description: this.newItemDesc.trim(),
        amount: Number(this.newItemAmount),
        beneficiary: this.newItemBeneficiary
      }).subscribe({
        next: () => {
          this.showAddItemModal.set(false);
          this.showAlert('Expense saved.');
          this.selectEvent(evId);
        }
      });
    }
  }

  async deleteEventItem(itemId: string): Promise<void> {
    const evId = this.selectedEventId();
    if (!evId) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Delete Expense Item',
      message: 'Delete this expense item?',
      confirmLabel: 'Delete'
    });
    if (!ok) return;
    this.khataService.deleteEventItem(itemId).subscribe({
      next: () => {
        this.showAlert('Expense deleted.');
        this.selectEvent(evId);
      }
    });
  }

  // Fund CRUD
  openAddFundModal(): void {
    this.editingFundId.set(null);
    this.newFundContributor = '';
    this.newFundAmount = null;
    this.showAddFundModal.set(true);
  }

  openEditFundModal(fund: KhataEventFund): void {
    this.editingFundId.set(fund.id);
    this.newFundContributor = fund.contributorName;
    this.newFundAmount = fund.amount;
    this.showAddFundModal.set(true);
  }

  submitEventFund(): void {
    const evId = this.selectedEventId();
    if (!evId || !this.newFundContributor.trim() || !this.newFundAmount) {
      this.showAlert('Please enter contributor name and amount.', 'error');
      return;
    }
    const editFundId = this.editingFundId();
    if (editFundId) {
      this.khataService.updateEventFund(editFundId, {
        contributorName: this.newFundContributor.trim(),
        amount: Number(this.newFundAmount)
      }).subscribe({
        next: () => {
          this.showAddFundModal.set(false);
          this.editingFundId.set(null);
          this.showAlert('Contributor updated.');
          this.selectEvent(evId);
        }
      });
    } else {
      this.khataService.addEventFund(evId, {
        contributorName: this.newFundContributor.trim(),
        amount: Number(this.newFundAmount)
      }).subscribe({
        next: () => {
          this.showAddFundModal.set(false);
          this.showAlert('Contributor fund added.');
          this.selectEvent(evId);
        }
      });
    }
  }

  async deleteFund(fundId: string): Promise<void> {
    const evId = this.selectedEventId();
    if (!evId) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Delete Contributor Fund',
      message: 'Delete this contributor fund?',
      confirmLabel: 'Delete'
    });
    if (!ok) return;
    this.khataService.deleteEventFund(fundId).subscribe({
      next: () => {
        this.showAlert('Contributor removed.');
        this.selectEvent(evId);
      }
    });
  }

  // 1-Click Sheet Data Import
  async importSampleSheetData(): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Import Sample Sheet Data',
      message: 'Import all sample data from your sheets (Junaid, Mosin, Shahid Khan, Baji, Bank A/Cs, Shares, and Pune Shopping Trip)?',
      confirmLabel: 'Import Data',
      variant: 'primary'
    });
    if (!ok) return;
    this.loading.set(true);
    this.khataService.seedSheetData().subscribe({
      next: res => {
        this.loading.set(false);
        this.showAlert(res.message);
        this.loadParties();
        this.loadLiquidity();
        this.loadEvents();
      },
      error: () => {
        this.loading.set(false);
        this.showAlert('Failed to import sheet data.', 'error');
      }
    });
  }

  // Clear / Reset All Khata Data
  async confirmClearAllData(): Promise<void> {
    const ok = await this.confirmDialog.confirm({
      title: 'Reset All Local Khata Data',
      message: 'Are you sure you want to RESET & CLEAR ALL Local Khata data (parties, transactions, accounts, and shopping projects)? This will let you start completely fresh.',
      confirmLabel: 'Reset All Data'
    });
    if (!ok) return;
    this.loading.set(true);
    this.khataService.clearAllKhataData().subscribe({
      next: res => {
        this.loading.set(false);
        this.showAlert(res.message);
        this.parties.set([]);
        this.summary.set(null);
        this.activePartyDetail.set(null);
        this.events.set([]);
        this.currentEvent.set(null);
        this.selectedEventId.set(null);
        this.loadParties();
        this.loadLiquidity();
        this.loadEvents();
      },
      error: () => {
        this.loading.set(false);
        this.showAlert('Failed to clear data.', 'error');
      }
    });
  }
}
