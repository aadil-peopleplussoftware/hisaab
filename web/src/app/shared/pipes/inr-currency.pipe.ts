import { Pipe, PipeTransform, inject } from '@angular/core';
import { ThemeService } from '../../core/services/theme.service';

@Pipe({
  name: 'inrCurrency',
  standalone: true,
  pure: false
})
export class InrCurrencyPipe implements PipeTransform {
  private readonly themeService?: ThemeService;

  constructor() {
    try {
      this.themeService = inject(ThemeService, { optional: true }) ?? undefined;
    } catch {
      this.themeService = undefined;
    }
  }

  transform(value: number | string | null | undefined, showSymbol: boolean = true): string {
    if (this.themeService) {
      return this.themeService.formatCurrency(value, showSymbol);
    }
    const sym = '₹';

    if (value === null || value === undefined || value === '') {
      return showSymbol ? `${sym}0.00` : '0.00';
    }

    const num = typeof value === 'number' ? value : parseFloat(value);
    if (isNaN(num)) {
      return showSymbol ? `${sym}0.00` : '0.00';
    }

    const isNegative = num < 0;
    const absolute = Math.abs(num);
    const [integerPart, decimalPartRaw] = absolute.toFixed(2).split('.');
    const decimalPart = decimalPartRaw || '00';

    let formattedInteger = integerPart;
    if (integerPart.length > 3) {
      const lastThree = integerPart.substring(integerPart.length - 3);
      const remaining = integerPart.substring(0, integerPart.length - 3);
      const groupedRemaining = remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
      formattedInteger = `${groupedRemaining},${lastThree}`;
    }

    return `${isNegative ? '-' : ''}${showSymbol ? sym : ''}${formattedInteger}.${decimalPart}`;
  }
}

