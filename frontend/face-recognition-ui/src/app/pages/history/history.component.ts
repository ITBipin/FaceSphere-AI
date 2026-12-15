import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { RecognitionHistorySummary } from '../../models/face-recognition.models';
import { FaceRecognitionApiService } from '../../services/face-recognition-api.service';

@Component({
  selector: 'app-history',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Recognition History</h1>
          <p class="page-subtitle">Recent verification attempts logged in SQL Server (without storing unknown images)</p>
        </div>
        <button mat-stroked-button (click)="loadHistory()" [disabled]="loading()">
          <mat-icon>refresh</mat-icon>
          Refresh Logs
        </button>
      </div>

      @if (loading()) {
        <div class="loading-box">
          <mat-spinner diameter="32"></mat-spinner>
          <span>Loading recognition logs...</span>
        </div>
      } @else if (summary(); as data) {
        <div class="summary-strip">
          <mat-card class="card-surface mini-stat">
            <span>Total</span>
            <strong>{{ data.totalAttempts }}</strong>
          </mat-card>
          <mat-card class="card-surface mini-stat">
            <span>Matched</span>
            <strong style="color: #16a34a;">{{ data.matchedAttempts }}</strong>
          </mat-card>
          <mat-card class="card-surface mini-stat">
            <span>Unmatched / Rejected</span>
            <strong style="color: #dc2626;">{{ data.unmatchedAttempts }}</strong>
          </mat-card>
          <mat-card class="card-surface mini-stat">
            <span>No Face</span>
            <strong>{{ data.noFaceAttempts }}</strong>
          </mat-card>
        </div>

        <mat-card class="card-surface table-card">
          @if (data.logs.length === 0) {
            <div class="empty-msg">No recognition logs recorded yet.</div>
          } @else {
            <table mat-table [dataSource]="data.logs" class="full-table">
              <ng-container matColumnDef="id">
                <th mat-header-cell *matHeaderCellDef>#</th>
                <td mat-cell *matCellDef="let row">{{ row.id }}</td>
              </ng-container>

              <ng-container matColumnDef="status">
                <th mat-header-cell *matHeaderCellDef>Status</th>
                <td mat-cell *matCellDef="let row">
                  <span class="status-tag" [ngClass]="tagClass(row.recognitionStatus)">
                    {{ row.recognitionStatus }}
                  </span>
                </td>
              </ng-container>

              <ng-container matColumnDef="similarity">
                <th mat-header-cell *matHeaderCellDef>Cosine Similarity</th>
                <td mat-cell *matCellDef="let row">
                  {{ row.similarityScore !== null ? (row.similarityScore | number:'1.4-4') : '—' }}
                </td>
              </ng-container>

              <ng-container matColumnDef="latency">
                <th mat-header-cell *matHeaderCellDef>Latency</th>
                <td mat-cell *matCellDef="let row">{{ row.processingTimeMs }} ms</td>
              </ng-container>

              <ng-container matColumnDef="createdAt">
                <th mat-header-cell *matHeaderCellDef>Timestamp</th>
                <td mat-cell *matCellDef="let row">{{ row.createdAt | date:'medium' }}</td>
              </ng-container>

              <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
              <tr mat-row *matRowDef="let row; columns: displayedColumns;"></tr>
            </table>
          }
        </mat-card>
      }
    </div>
  `,
  styles: [`
    .loading-box {
      display: flex;
      gap: 12px;
      align-items: center;
      padding: 32px;
      justify-content: center;
    }
    .summary-strip {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 14px;
      margin-bottom: 18px;
    }
    @media (max-width: 720px) {
      .summary-strip {
        grid-template-columns: repeat(2, 1fr);
      }
    }
    .mini-stat {
      padding: 16px !important;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .mini-stat span {
      font-size: 0.82rem;
      color: var(--text-secondary);
    }
    .mini-stat strong {
      font-size: 1.5rem;
    }
    .table-card {
      padding: 8px 16px !important;
      overflow-x: auto;
    }
    .full-table {
      width: 100%;
    }
    .empty-msg {
      padding: 28px;
      text-align: center;
      color: var(--text-secondary);
    }
    .status-tag {
      display: inline-block;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 0.75rem;
      font-weight: 600;
      background: var(--neutral-bg);
      color: var(--text-primary);
    }
    .status-tag.ok {
      background: var(--match-bg);
      color: #166534;
    }
    .status-tag.bad {
      background: var(--unmatch-bg);
      color: #991b1b;
    }
    .status-tag.warn {
      background: var(--warn-bg);
      color: #92400e;
    }
  `]
})
export class HistoryComponent implements OnInit {
  private readonly api = inject(FaceRecognitionApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly summary = signal<RecognitionHistorySummary | null>(null);
  readonly displayedColumns = ['id', 'status', 'similarity', 'latency', 'createdAt'];

  ngOnInit(): void {
    this.loadHistory();
  }

  loadHistory(): void {
    this.loading.set(true);
    this.api
      .getRecognitionHistory(50)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.summary.set(data);
          this.loading.set(false);
        },
        error: () => {
          this.summary.set(null);
          this.loading.set(false);
        }
      });
  }

  tagClass(status: string): string {
    if (status === 'RECORD_MATCHED') return 'ok';
    if (status === 'RECORD_UNMATCHED' || status === 'MULTIPLE_FACES_DETECTED') return 'bad';
    if (status === 'LOW_IMAGE_QUALITY') return 'warn';
    return '';
  }
}
