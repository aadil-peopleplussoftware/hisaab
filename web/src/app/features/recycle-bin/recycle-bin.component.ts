import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { RecycleBinService, RecycleBinItem } from './services/recycle-bin.service';
import { ThemeService } from '../../core/services/theme.service';

@Component({
  selector: 'app-recycle-bin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './recycle-bin.component.html',
  styleUrl: './recycle-bin.component.scss'
})
export class RecycleBinComponent implements OnInit {
  public recycleBinService = inject(RecycleBinService);
  public themeService = inject(ThemeService);

  public activeModule = signal<string>('all');
  public searchQuery = '';
  public currentPage = signal<number>(1);
  public pageSize = 20;

  public selectedItemForPurge = signal<RecycleBinItem | null>(null);
  public showPurgeModal = signal<boolean>(false);
  public showEmptyModal = signal<boolean>(false);
  public actionLoading = signal<boolean>(false);

  public toastMessage = signal<string | null>(null);
  public isToastError = signal<boolean>(false);

  public Math = Math;

  private searchDebounceTimer: any;

  ngOnInit(): void {
    this.loadItems();
  }

  public getActiveModuleCount(): number {
    const counts = this.recycleBinService.moduleCounts();
    const mod = this.activeModule().toLowerCase();
    switch (mod) {
      case 'transactions': return counts.transactions;
      case 'categories': return counts.categories;
      case 'loans': return counts.loans;
      case 'epfo': return counts.epfo;
      case 'investments': return counts.investments;
      case 'business': return counts.business;
      default: return counts.all;
    }
  }

  public setModule(mod: string): void {
    this.activeModule.set(mod);
    this.currentPage.set(1);
    this.loadItems();
  }

  public setPage(p: number): void {
    this.currentPage.set(p);
    this.loadItems();
  }

  public onSearchChange(): void {
    if (this.searchDebounceTimer) {
      clearTimeout(this.searchDebounceTimer);
    }
    this.searchDebounceTimer = setTimeout(() => {
      this.currentPage.set(1);
      this.loadItems();
    }, 300);
  }

  public clearSearch(): void {
    this.searchQuery = '';
    this.currentPage.set(1);
    this.loadItems();
  }

  public loadItems(): void {
    this.recycleBinService.getItems(
      this.activeModule(),
      this.searchQuery,
      this.currentPage(),
      this.pageSize
    ).subscribe({
      error: () => {
        this.showToast('Could not load deleted items from server.', true);
      }
    });
  }

  public restore(item: RecycleBinItem): void {
    this.actionLoading.set(true);
    this.recycleBinService.restoreItem(item.module, item.id).subscribe({
      next: res => {
        this.themeService.playSuccessSound();
        this.actionLoading.set(false);
        this.showToast(res.message || `Successfully restored ${item.title}.`, false);
        this.loadItems();
      },
      error: err => {
        this.actionLoading.set(false);
        const errMsg = err?.error?.error || err?.error?.message || 'Failed to restore item.';
        this.showToast(errMsg, true);
      }
    });
  }

  public openPurgeModal(item: RecycleBinItem): void {
    this.selectedItemForPurge.set(item);
    this.showPurgeModal.set(true);
  }

  public confirmPurge(): void {
    const item = this.selectedItemForPurge();
    if (!item) return;

    this.actionLoading.set(true);
    this.recycleBinService.permanentDelete(item.module, item.id).subscribe({
      next: res => {
        this.themeService.playDeleteSound();
        this.actionLoading.set(false);
        this.showPurgeModal.set(false);
        this.selectedItemForPurge.set(null);
        this.showToast(res.message || 'Item permanently deleted from database.', false);
        this.loadItems();
      },
      error: err => {
        this.actionLoading.set(false);
        const errMsg = err?.error?.error || err?.error?.message || 'Failed to purge item.';
        this.showToast(errMsg, true);
      }
    });
  }

  public openEmptyModal(): void {
    this.showEmptyModal.set(true);
  }

  public confirmEmpty(): void {
    this.actionLoading.set(true);
    const mod = this.activeModule() === 'all' ? undefined : this.activeModule();
    this.recycleBinService.emptyRecycleBin(mod).subscribe({
      next: res => {
        this.themeService.playDeleteSound();
        this.actionLoading.set(false);
        this.showEmptyModal.set(false);
        this.showToast(res.message || 'Recycle bin emptied successfully.', false);
        this.loadItems();
      },
      error: err => {
        this.actionLoading.set(false);
        const errMsg = err?.error?.error || err?.error?.message || 'Failed to empty recycle bin.';
        this.showToast(errMsg, true);
      }
    });
  }

  private showToast(msg: string, isError: boolean): void {
    this.toastMessage.set(msg);
    this.isToastError.set(isError);
    setTimeout(() => {
      if (this.toastMessage() === msg) {
        this.toastMessage.set(null);
      }
    }, 4500);
  }
}

