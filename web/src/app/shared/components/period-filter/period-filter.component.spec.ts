import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PeriodFilterComponent } from './period-filter.component';
import { PeriodFilterParams } from '../../models/common.model';

describe('PeriodFilterComponent', () => {
  let component: PeriodFilterComponent;
  let fixture: ComponentFixture<PeriodFilterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PeriodFilterComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(PeriodFilterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should navigate days using local calendar dates without off-by-one UTC shift', () => {
    const emitted: PeriodFilterParams[] = [];
    component.filterChange.subscribe((val: PeriodFilterParams) => emitted.push(val));

    component.setMode('day');
    component.selectedDate.set('2026-03-01');
    component.prevDay();
    expect(component.selectedDate()).toBe('2026-02-28');

    component.nextDay();
    expect(component.selectedDate()).toBe('2026-03-01');
    expect(emitted.at(-1)?.date).toBe('2026-03-01');
  });

  it('should initialize Today matching local calendar YYYY-MM-DD', () => {
    const now = new Date();
    const expectedToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    component.setToday();
    expect(component.selectedDate()).toBe(expectedToday);
  });
});
