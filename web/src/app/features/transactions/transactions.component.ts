import { Component, inject, OnInit, signal, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterModule } from '@angular/router';
import { TransactionsService } from './services/transactions.service';
import { AttachmentMetadata, Category, MonthlySummary, Transaction, TransactionType } from './models/transaction.model';
import { InrCurrencyPipe } from '../../shared/pipes/inr-currency.pipe';
import { DeletionPermissionsService } from '../../core/services/deletion-permissions.service';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogService } from '../../core/services/confirm-dialog.service';

export type DatePreset =
  | 'month'
  | 'year'
  | 'today'
  | 'yesterday'
  | 'thisWeek'
  | 'last7Days'
  | 'lastMonth'
  | 'last30Days'
  | 'thisYear'
  | 'all'
  | 'custom';

@Component({
  selector: 'app-transactions',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, InrCurrencyPipe],
  templateUrl: './transactions.component.html',
  styleUrl: './transactions.component.scss'
})
export class TransactionsComponent implements OnInit {
  private readonly transactionsService = inject(TransactionsService);
  private readonly fb = inject(FormBuilder);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly toast = inject(ToastService);
  private readonly confirmDialog = inject(ConfirmDialogService);
  public readonly deletionPermissionsService = inject(DeletionPermissionsService);
  public readonly themeService = inject(ThemeService);

  readonly transactions = signal<Transaction[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly summary = signal<MonthlySummary | null>(null);

  readonly availableYears: number[] = [2028, 2027, 2026, 2025, 2024, 2023, 2022, 2021, 2020];
  readonly now = new Date();
  readonly selectedFilterYear = signal<number>(new Date().getFullYear());
  readonly selectedFilterMonth = signal<number | 'all'>(new Date().getMonth() + 1);
  readonly popoverYear = signal<number>(new Date().getFullYear());

  readonly monthsList = [
    { value: 1, name: 'Jan', fullName: 'January' },
    { value: 2, name: 'Feb', fullName: 'February' },
    { value: 3, name: 'Mar', fullName: 'March' },
    { value: 4, name: 'Apr', fullName: 'April' },
    { value: 5, name: 'May', fullName: 'May' },
    { value: 6, name: 'Jun', fullName: 'June' },
    { value: 7, name: 'Jul', fullName: 'July' },
    { value: 8, name: 'Aug', fullName: 'August' },
    { value: 9, name: 'Sep', fullName: 'September' },
    { value: 10, name: 'Oct', fullName: 'October' },
    { value: 11, name: 'Nov', fullName: 'November' },
    { value: 12, name: 'Dec', fullName: 'December' },
  ];

  readonly selectedMonth = signal<string>(new Date().toISOString().substring(0, 7));
  readonly selectedType = signal<TransactionType | null>(null);
  readonly selectedCategory = signal<string | null>(null);
  readonly searchTerm = signal<string>('');

  // Custom Date Filter States
  readonly activeDatePreset = signal<DatePreset>('month');
  readonly isDateDropdownOpen = signal<boolean>(false);
  readonly customStartDate = signal<string>('');
  readonly customEndDate = signal<string>('');

  // Pagination States
  readonly totalCount = signal<number>(0);
  readonly totalPages = signal<number>(1);
  readonly currentPage = signal<number>(1);
  readonly pageSize = signal<number>(100);

  paginationStart(): number {
    if (this.totalCount() === 0) return 0;
    return (this.currentPage() - 1) * this.pageSize() + 1;
  }

  paginationEnd(): number {
    return Math.min(this.currentPage() * this.pageSize(), this.totalCount());
  }

  onPageSizeChange(event: Event): void {
    const val = Number((event.target as HTMLSelectElement).value);
    this.pageSize.set(val);
    this.currentPage.set(1);
    this.loadTransactions();
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
      this.loadTransactions();
    }
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.isDateDropdownOpen.set(false);
  }

  toggleDateDropdown(event: Event): void {
    event.stopPropagation();
    this.isDateDropdownOpen.update(v => !v);
  }

  closeDateDropdown(): void {
    this.isDateDropdownOpen.set(false);
  }

  onFilterMonthChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    if (val === 'all') {
      this.selectedFilterMonth.set('all');
      this.activeDatePreset.set('year');
    } else {
      const numMo = Number(val);
      this.selectedFilterMonth.set(numMo);
      this.activeDatePreset.set('month');
      this.selectedMonth.set(`${this.selectedFilterYear()}-${String(numMo).padStart(2, '0')}`);
    }
    this.currentPage.set(1);
    this.loadTransactions();
  }

  onFilterYearChange(event: Event): void {
    const val = Number((event.target as HTMLSelectElement).value);
    this.selectedFilterYear.set(val);
    this.popoverYear.set(val);
    const mo = this.selectedFilterMonth();
    if (mo !== 'all') {
      this.selectedMonth.set(`${val}-${String(mo).padStart(2, '0')}`);
    }
    this.currentPage.set(1);
    this.loadTransactions();
  }

  stepMonth(delta: number): void {
    let yr = this.selectedFilterYear();
    let mo = this.selectedFilterMonth();
    if (mo === 'all') {
      yr += delta;
      this.selectedFilterYear.set(yr);
      this.popoverYear.set(yr);
      this.activeDatePreset.set('year');
    } else {
      let numMo = Number(mo) + delta;
      if (numMo < 1) {
        numMo = 12;
        yr -= 1;
      } else if (numMo > 12) {
        numMo = 1;
        yr += 1;
      }
      this.selectedFilterYear.set(yr);
      this.popoverYear.set(yr);
      this.selectedFilterMonth.set(numMo);
      this.selectedMonth.set(`${yr}-${String(numMo).padStart(2, '0')}`);
      this.activeDatePreset.set('month');
    }
    this.currentPage.set(1);
    this.loadTransactions();
  }

  stepPopoverYear(delta: number): void {
    this.popoverYear.update(y => y + delta);
  }

  onPopoverYearChange(event: Event): void {
    const val = Number((event.target as HTMLSelectElement).value);
    this.popoverYear.set(val);
  }

  selectMonthAndYear(month: number | 'all', year?: number): void {
    const targetYear = year ?? this.popoverYear();
    this.selectedFilterYear.set(targetYear);
    this.popoverYear.set(targetYear);
    this.selectedFilterMonth.set(month);
    if (month === 'all') {
      this.activeDatePreset.set('year');
    } else {
      this.activeDatePreset.set('month');
      this.selectedMonth.set(`${targetYear}-${String(month).padStart(2, '0')}`);
    }
    this.isDateDropdownOpen.set(false);
    this.currentPage.set(1);
    this.loadTransactions();
  }

  applyPreset(preset: DatePreset): void {
    this.activeDatePreset.set(preset);
    const now = new Date();
    if (preset === 'month') {
      const yr = now.getFullYear();
      const mo = now.getMonth() + 1;
      this.selectedFilterYear.set(yr);
      this.selectedFilterMonth.set(mo);
      this.popoverYear.set(yr);
      this.selectedMonth.set(`${yr}-${String(mo).padStart(2, '0')}`);
    } else if (preset === 'lastMonth') {
      const prevM = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const yr = prevM.getFullYear();
      const mo = prevM.getMonth() + 1;
      this.selectedFilterYear.set(yr);
      this.selectedFilterMonth.set(mo);
      this.popoverYear.set(yr);
      this.selectedMonth.set(`${yr}-${String(mo).padStart(2, '0')}`);
    } else if (preset === 'thisYear') {
      const yr = now.getFullYear();
      this.selectedFilterYear.set(yr);
      this.selectedFilterMonth.set('all');
      this.popoverYear.set(yr);
    }
    this.isDateDropdownOpen.set(false);
    this.currentPage.set(1);
    this.loadTransactions();
  }

  onCustomStartDateChange(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.customStartDate.set(val);
  }

  onCustomEndDateChange(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.customEndDate.set(val);
  }

  applyCustomRange(): void {
    if (this.customStartDate() && this.customEndDate()) {
      this.activeDatePreset.set('custom');
      this.isDateDropdownOpen.set(false);
      this.currentPage.set(1);
      this.loadTransactions();
    }
  }

  resetToCurrentMonth(event?: Event): void {
    if (event) event.stopPropagation();
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    this.selectedFilterYear.set(currentYear);
    this.selectedFilterMonth.set(currentMonth);
    this.popoverYear.set(currentYear);
    this.selectedMonth.set(`${currentYear}-${String(currentMonth).padStart(2, '0')}`);
    this.activeDatePreset.set('month');
    this.customStartDate.set('');
    this.customEndDate.set('');
    this.isDateDropdownOpen.set(false);
    this.currentPage.set(1);
    this.loadTransactions();
  }

  isCustomOrPresetActive(): boolean {
    const p = this.activeDatePreset();
    if (p === 'custom' || p === 'today' || p === 'yesterday' || p === 'thisWeek' || p === 'last7Days' || p === 'last30Days' || p === 'all') {
      return true;
    }
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;
    if (p === 'year') {
      return this.selectedFilterYear() !== currentYear;
    }
    if (p === 'month') {
      return this.selectedFilterYear() !== currentYear || this.selectedFilterMonth() !== currentMonth;
    }
    return false;
  }

  dateFilterLabel(): string {
    const p = this.activeDatePreset();
    if (p === 'today') return '⚡ Today';
    if (p === 'yesterday') return 'Yesterday';
    if (p === 'thisWeek') return 'This Week';
    if (p === 'last7Days') return 'Last 7 Days';
    if (p === 'month') {
      const mo = this.selectedFilterMonth();
      const yr = this.selectedFilterYear();
      if (mo === 'all') return `Year ${yr}`;
      const mObj = this.monthsList.find(m => m.value === mo);
      return `${mObj ? mObj.name : mo} ${yr}`;
    }
    if (p === 'year') return `Year ${this.selectedFilterYear()}`;
    if (p === 'lastMonth') return 'Last Month';
    if (p === 'last30Days') return 'Last 30 Days';
    if (p === 'thisYear') return `Year ${new Date().getFullYear()}`;
    if (p === 'all') return 'All Time';
    if (p === 'custom') {
      if (this.customStartDate() && this.customEndDate()) {
        return `${this.formatShortDate(this.customStartDate())} - ${this.formatShortDate(this.customEndDate())}`;
      }
      return 'Custom Range';
    }
    return 'Filter Date';
  }

  private formatShortDate(iso: string): string {
    if (!iso) return '';
    const parts = iso.split('-');
    if (parts.length === 3) {
      const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
      return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
    }
    return iso;
  }

  private formatDateIso(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  readonly isLoading = signal<boolean>(false);
  readonly isModalOpen = signal<boolean>(false);
  readonly isSaving = signal<boolean>(false);
  readonly editingId = signal<string | null>(null);

  // Attachment state for Create/Edit Modal
  readonly currentAttachment = signal<AttachmentMetadata | null>(null);
  readonly isUploadingAttachment = signal<boolean>(false);
  readonly uploadError = signal<string | null>(null);
  readonly isDragging = signal<boolean>(false);

  // Lightbox Viewer state
  readonly viewerModalOpen = signal<boolean>(false);
  readonly viewerItem = signal<{ url: string; fileName: string; fileType?: string; size?: number } | null>(null);
  readonly viewerZoom = signal<number>(1);
  readonly viewerRotation = signal<number>(0);
  readonly safeViewerUrl = signal<SafeResourceUrl | null>(null);

  readonly txnForm = this.fb.group({
    type: [2 as TransactionType, [Validators.required]],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    categoryId: ['', [Validators.required]],
    transactionDate: [new Date().toISOString().substring(0, 10), [Validators.required]],
    note: ['']
  });

  ngOnInit(): void {
    this.loadCategories();
    this.loadTransactions();
  }

  loadCategories(): void {
    this.transactionsService.getCategories().subscribe({
      next: (cats) => this.categories.set(cats)
    });
  }

  loadTransactions(): void {
    this.isLoading.set(true);

    const preset = this.activeDatePreset();
    let monthParam: string | undefined = undefined;
    let startParam: string | undefined = undefined;
    let endParam: string | undefined = undefined;

    if (preset === 'month') {
      const yr = this.selectedFilterYear();
      const mo = this.selectedFilterMonth();
      if (mo === 'all') {
        startParam = `${yr}-01-01`;
        endParam = `${yr}-12-31`;
      } else {
        monthParam = `${yr}-${String(mo).padStart(2, '0')}`;
      }
    } else if (preset === 'year') {
      const yr = this.selectedFilterYear();
      startParam = `${yr}-01-01`;
      endParam = `${yr}-12-31`;
    } else if (preset === 'all') {
      monthParam = 'all';
    } else if (preset === 'today') {
      const today = this.formatDateIso(new Date());
      startParam = today;
      endParam = today;
    } else if (preset === 'yesterday') {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      const y = this.formatDateIso(d);
      startParam = y;
      endParam = y;
    } else if (preset === 'thisWeek') {
      const now = new Date();
      const day = now.getDay();
      const diffToMonday = (day === 0 ? -6 : 1) - day;
      const monday = new Date(now);
      monday.setDate(now.getDate() + diffToMonday);
      startParam = this.formatDateIso(monday);
      endParam = this.formatDateIso(now);
    } else if (preset === 'last7Days') {
      const now = new Date();
      const past = new Date(now);
      past.setDate(now.getDate() - 6);
      startParam = this.formatDateIso(past);
      endParam = this.formatDateIso(now);
    } else if (preset === 'lastMonth') {
      const now = new Date();
      const prevM = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const y = prevM.getFullYear();
      const m = String(prevM.getMonth() + 1).padStart(2, '0');
      monthParam = `${y}-${m}`;
    } else if (preset === 'last30Days') {
      const now = new Date();
      const past = new Date(now);
      past.setDate(now.getDate() - 29);
      startParam = this.formatDateIso(past);
      endParam = this.formatDateIso(now);
    } else if (preset === 'thisYear') {
      const now = new Date();
      startParam = `${now.getFullYear()}-01-01`;
      endParam = `${now.getFullYear()}-12-31`;
    } else if (preset === 'custom') {
      startParam = this.customStartDate();
      endParam = this.customEndDate();
    }

    this.transactionsService.getTransactions({
      month: monthParam,
      startDate: startParam,
      endDate: endParam,
      type: this.selectedType() || undefined,
      categoryId: this.selectedCategory() || undefined,
      search: this.searchTerm() || undefined,
      page: this.currentPage(),
      pageSize: this.pageSize()
    }).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.transactions.set(res.transactions.items);
        this.totalCount.set(res.transactions.totalCount);
        this.totalPages.set(res.transactions.totalPages);
        this.summary.set(res.summary);
      },
      error: () => this.isLoading.set(false)
    });
  }

  onMonthChange(month: string): void {
    this.selectedMonth.set(month);
    this.currentPage.set(1);
    this.loadTransactions();
  }

  setTypeFilter(type: TransactionType | null): void {
    this.selectedType.set(type);
    this.currentPage.set(1);
    this.loadTransactions();
  }

  onCategoryChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value;
    this.selectedCategory.set(val || null);
    this.currentPage.set(1);
    this.loadTransactions();
  }

  onSearchInput(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    this.searchTerm.set(val);
    this.currentPage.set(1);
    this.loadTransactions();
  }

  filteredModalCategories(): Category[] {
    const currentType = this.txnForm.get('type')?.value;
    return this.categories().filter(c => c.type === currentType);
  }

  onModalTypeChange(): void {
    const cats = this.filteredModalCategories();
    if (cats.length > 0) {
      this.txnForm.patchValue({ categoryId: cats[0].id });
    }
  }

  openCreateModal(): void {
    this.editingId.set(null);
    this.currentAttachment.set(null);
    this.uploadError.set(null);
    const initialType = (this.selectedType() || 2) as TransactionType;
    this.txnForm.reset({
      type: initialType,
      amount: null,
      categoryId: '',
      transactionDate: new Date().toISOString().substring(0, 10),
      note: ''
    });
    this.onModalTypeChange();
    this.isModalOpen.set(true);
  }

  openEditModal(txn: Transaction): void {
    this.editingId.set(txn.id);
    this.uploadError.set(null);

    if (txn.attachmentUrl || txn.attachmentId) {
      this.currentAttachment.set({
        id: txn.attachmentId || '',
        fileName: txn.attachmentFileName || 'Receipt',
        originalFileName: txn.attachmentFileName || 'Receipt',
        contentType: txn.attachmentFileType || 'image/jpeg',
        fileSizeBytes: txn.attachmentFileSize || 0,
        fileUrl: txn.attachmentUrl || `/api/v1/attachments/${txn.attachmentId}`
      });
    } else {
      this.currentAttachment.set(null);
    }

    this.txnForm.patchValue({
      type: txn.type,
      amount: txn.amount,
      categoryId: txn.categoryId,
      transactionDate: txn.transactionDate.substring(0, 10),
      note: txn.note || ''
    });
    this.isModalOpen.set(true);
  }

  closeModal(): void {
    this.isModalOpen.set(false);
  }

  // --- Attachment Upload & Drag-and-Drop & Clipboard Paste Handlers ---
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.uploadFile(input.files[0]);
      input.value = '';
    }
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);

    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      this.uploadFile(event.dataTransfer.files[0]);
    }
  }

  @HostListener('window:paste', ['$event'])
  onWindowPaste(event: ClipboardEvent): void {
    if (!this.isModalOpen()) return;
    const items = event.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          this.uploadFile(file);
          break;
        }
      }
    }
  }

  uploadFile(file: File): void {
    // Check 15MB limit
    if (file.size > 15 * 1024 * 1024) {
      this.uploadError.set('File size exceeds the 15 MB limit.');
      return;
    }

    this.isUploadingAttachment.set(true);
    this.uploadError.set(null);

    this.transactionsService.uploadAttachment(file).subscribe({
      next: (metadata) => {
        this.currentAttachment.set(metadata);
        this.isUploadingAttachment.set(false);
        this.themeService.playSuccessSound();
      },
      error: (err) => {
        this.isUploadingAttachment.set(false);
        const msg = err?.error?.error || 'Failed to upload attachment. Please ensure it is an image or PDF.';
        this.uploadError.set(msg);
      }
    });
  }

  removeAttachment(): void {
    this.currentAttachment.set(null);
    this.uploadError.set(null);
  }

  // --- Lightbox / Viewer Helpers ---
  openViewerForTxn(txn: Transaction, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    const url = txn.attachmentUrl || (txn.attachmentId ? `/api/v1/attachments/${txn.attachmentId}` : '');
    if (!url) return;

    this.viewerItem.set({
      url,
      fileName: txn.attachmentFileName || 'Receipt',
      fileType: txn.attachmentFileType,
      size: txn.attachmentFileSize
    });

    if (this.isPdfFile(txn.attachmentFileType, txn.attachmentFileName)) {
      this.safeViewerUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(url));
    } else {
      this.safeViewerUrl.set(null);
    }

    this.viewerZoom.set(1);
    this.viewerRotation.set(0);
    this.viewerModalOpen.set(true);
  }

  openViewerForCurrent(): void {
    const att = this.currentAttachment();
    if (!att) return;

    this.viewerItem.set({
      url: att.fileUrl,
      fileName: att.originalFileName,
      fileType: att.contentType,
      size: att.fileSizeBytes
    });

    if (this.isPdfFile(att.contentType, att.originalFileName)) {
      this.safeViewerUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(att.fileUrl));
    } else {
      this.safeViewerUrl.set(null);
    }

    this.viewerZoom.set(1);
    this.viewerRotation.set(0);
    this.viewerModalOpen.set(true);
  }

  closeViewer(): void {
    this.viewerModalOpen.set(false);
    this.viewerItem.set(null);
    this.safeViewerUrl.set(null);
  }

  zoomIn(): void {
    this.viewerZoom.update(z => Math.min(Number((z + 0.25).toFixed(2)), 3.0));
  }

  zoomOut(): void {
    this.viewerZoom.update(z => Math.max(Number((z - 0.25).toFixed(2)), 0.5));
  }

  rotate(): void {
    this.viewerRotation.update(r => (r + 90) % 360);
  }

  resetView(): void {
    this.viewerZoom.set(1);
    this.viewerRotation.set(0);
  }

  @HostListener('window:keydown.escape')
  onEscapeKey(): void {
    if (this.viewerModalOpen()) {
      this.closeViewer();
    } else if (this.isModalOpen()) {
      this.closeModal();
    }
  }

  isImageFile(fileType?: string, fileName?: string): boolean {
    if (fileType && fileType.startsWith('image/')) return true;
    if (!fileName) return true; // Default fallback to image display
    const lower = fileName.toLowerCase();
    return lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') ||
           lower.endsWith('.webp') || lower.endsWith('.gif') || lower.endsWith('.bmp') || lower.endsWith('.svg');
  }

  isPdfFile(fileType?: string, fileName?: string): boolean {
    if (fileType === 'application/pdf') return true;
    if (!fileName) return false;
    return fileName.toLowerCase().endsWith('.pdf');
  }

  formatFileSize(bytes?: number): string {
    if (!bytes || bytes <= 0) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  getDownloadUrl(url?: string): string {
    if (!url) return '';
    if (url.includes('/api/v1/attachments/') && !url.includes('/download')) {
      return `${url}/download`;
    }
    return url;
  }

  // --- Submit & Delete ---
  onSubmit(): void {
    if (this.txnForm.invalid) return;

    this.isSaving.set(true);
    const val = this.txnForm.getRawValue();
    const att = this.currentAttachment();

    const payload = {
      type: val.type!,
      amount: Number(val.amount!),
      categoryId: val.categoryId!,
      transactionDate: val.transactionDate!,
      note: val.note || undefined,
      attachmentId: att ? att.id : undefined,
      attachmentUrl: att ? att.fileUrl : undefined,
      attachmentFileName: att ? att.originalFileName : undefined,
      attachmentFileType: att ? att.contentType : undefined,
      attachmentFileSize: att ? att.fileSizeBytes : undefined
    };

    if (this.editingId()) {
      this.transactionsService.updateTransaction(this.editingId()!, payload).subscribe({
        next: () => {
          this.themeService.playSuccessSound();
          this.isSaving.set(false);
          this.closeModal();
          this.loadTransactions();
        },
        error: () => this.isSaving.set(false)
      });
    } else {
      this.transactionsService.createTransaction(payload).subscribe({
        next: () => {
          this.themeService.playSuccessSound();
          this.isSaving.set(false);
          this.closeModal();
          this.loadTransactions();
        },
        error: () => this.isSaving.set(false)
      });
    }
  }

  async onDelete(id: string): Promise<void> {
    if (!this.deletionPermissionsService.canDelete('transactions')) {
      this.toast.warning('Deletion is disabled for Transactions in Settings. Please turn it ON under Settings > Deletion Controls.');
      return;
    }
    const confirmed = await this.confirmDialog.confirm({
      title: 'Delete Transaction',
      message: 'Are you sure you want to delete this transaction? It will be moved to the Recycle Bin.',
      confirmLabel: 'Move to Recycle Bin'
    });
    if (confirmed) {
      this.transactionsService.deleteTransaction(id).subscribe({
        next: () => {
          this.themeService.playDeleteSound();
          this.toast.success('Transaction moved to Recycle Bin.');
          this.loadTransactions();
        },
        error: (err) => {
          const msg = err?.error?.message || err?.error?.error || 'Failed to delete transaction.';
          this.toast.error(msg);
        }
      });
    }
  }
}
