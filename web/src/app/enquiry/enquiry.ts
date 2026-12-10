import { Component, Injectable, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom, map } from 'rxjs';
import { Api } from '../core/api';
import { Icon } from '../ui/icon';

// What the dialog needs: nothing for "Contact us", or the itinerary text for "Enquire to book".
export interface EnquiryData { itinerary: string | null; }

// One service opens the same dialog from the header, footer, hero band and itinerary (FR-13).
@Injectable({ providedIn: 'root' })
export class EnquiryService {
  private dialog = inject(MatDialog);
  open(itinerary: string | null = null) {
    this.dialog.open<EnquiryDialog, EnquiryData>(EnquiryDialog, {
      data: { itinerary }, width: '560px', maxWidth: 'calc(100vw - 24px)', autoFocus: 'first-tabbable'
    });
  }
}

// The contact / booking enquiry form. Rules follow spec section 7.1.
@Component({
  selector: 'app-enquiry-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatCheckboxModule, Icon],
  templateUrl: './enquiry.html',
  styleUrl: './enquiry.scss'
})
export class EnquiryDialog {
  private api = inject(Api);
  private ref = inject(MatDialogRef<EnquiryDialog>);
  readonly data = inject<EnquiryData>(MAT_DIALOG_DATA);

  readonly sending = signal(false);
  readonly sent = signal<false | 'emailed' | 'saved'>(false);
  readonly failure = signal(''); // shown when email delivery fails; the form keeps its data so they can retry

  readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(60), Validators.pattern(/^[\p{L} -]+$/u)]],
    email: ['', [Validators.required, Validators.pattern(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/)]],
    notes: ['', Validators.maxLength(500)],
    consent: [false, Validators.requiredTrue]
  });
  // Signals so the counter and the Send button update instantly.
  readonly notesLength = toSignal(this.form.controls.notes.valueChanges.pipe(map(v => v.length)), { initialValue: 0 });
  readonly valid = toSignal(this.form.statusChanges.pipe(map(s => s === 'VALID')), { initialValue: false });

  // Each message says what is wrong AND how to fix it.
  nameError() {
    const c = this.form.controls.name;
    if (c.hasError('required')) return 'Enter your name so we know who to reply to.';
    if (c.hasError('minlength')) return 'Your name needs at least 2 letters.';
    if (c.hasError('pattern')) return 'Use letters, spaces and hyphens only. Remove any numbers or symbols.';
    return 'Keep your name to 60 characters or fewer.';
  }
  emailError() {
    return this.form.controls.email.hasError('required')
      ? 'Enter your email so we can reply.'
      : 'That email looks incomplete. Use the format name@example.com.';
  }

  async send() {
    if (this.sending() || this.sent()) return;
    if (this.form.invalid) return this.form.markAllAsTouched();
    this.sending.set(true);
    this.failure.set('');
    try {
      const result = await firstValueFrom(this.api.enquire({ ...this.form.getRawValue(), itinerary: this.data.itinerary }));
      this.sent.set(result.delivery ?? 'emailed');
    } catch (e) {
      this.failure.set(Api.message(e));
    } finally {
      this.sending.set(false);
    }
  }

  close() { this.ref.close(); }
}
