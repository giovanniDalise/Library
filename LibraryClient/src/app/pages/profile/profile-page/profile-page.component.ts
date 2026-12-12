import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { UserService } from '../../../services/user.service';
import { UserRoleService } from '../../../services/user-role.service';
import { User } from '../../../models/user/user';
import {FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { UpdatePersonalProfileRequest } from '../../../models/user/update-personal-profile-request';


@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './profile-page.component.html'
})
export class ProfilePageComponent implements OnInit {
  user: User | null = null;
  role: string | null = null;
  isLoading = false;
  isUploading = false;
  errorMessage = '';

  private readonly maxPhotoBytes = 2 * 1024 * 1024;
  private readonly allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  isEditing = false;
  isSaving = false;

  // metodo più veloce per scrivere un formgroup con il FormBuilder senza che vado a creare
  // new FormGroup({name: new FormCOntrol(""),...})
  // hai anche i validatori impostati anche nel be
  profileForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    surname: ['', [Validators.required, Validators.maxLength(100)]],
    phoneNumber: ['', [Validators.pattern(/^(\+?[0-9 ]{6,20})?$/)]],
  });

  constructor(
    private userService: UserService,
    private userRoleService: UserRoleService,
    private snackBar: MatSnackBar,
    private fb: FormBuilder
  ) {}

  ngOnInit(): void {
    this.role = this.userRoleService.getRole();   // il nome del ruolo c'è già nel token
    this.loadProfile();
  }

  private loadProfile(): void {
    this.isLoading = true;
    this.userService.getMe().subscribe({
      next: user => {
        this.user = user;
        this.isLoading = false;
      },
      error: () => {
        this.errorMessage = 'Unable to load your profile.';
        this.isLoading = false;
      }
    });
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';   // permette di riselezionare lo stesso file
    if (!file) return;

    if (!this.allowedTypes.includes(file.type)) {
      this.showError('Only JPEG, PNG or WebP images are allowed.');
      return;
    }
    if (file.size > this.maxPhotoBytes) {
      this.showError('Photo must be 2 MB or smaller.');
      return;
    }

    this.isUploading = true;
    this.userService.updatePhoto(file).subscribe({
      next: user => {
        this.user = user;
        this.isUploading = false;
        this.snackBar.open('Photo updated', undefined, { duration: 3000, panelClass: 'snackbar-success' });
      },
      error: (err: HttpErrorResponse) => {
        this.isUploading = false;
        this.showError(typeof err.error === 'string' ? err.error : 'Photo upload failed.');
      }
    });
  }

  private showError(message: string): void {
    this.snackBar.open(message, undefined, { duration: 4000, panelClass: 'snackbar-error' });
  }

  startEdit(): void {
    if (!this.user) return;

    this.profileForm.patchValue({
      name: this.user.name,
      surname: this.user.surname,
      phoneNumber: this.user.phoneNumber ?? ''
    });

    this.profileForm.markAsPristine();
    this.profileForm.markAsUntouched();
    
    this.isEditing = true;
  }
  //patchValue cambia i valori rimettendoli a quelli originali ma non azzera lo stato "toccato" dei campi. 
  // Se l'utente ha svuotato il nome, ha visto l'errore rosso e ha premuto Cancel, 
  // alla prossima apertura di Edit l'errore comparirebbe subito, anche se il form è ripartito da dati validi.
  // markAsPristine e markAsUntouched non modificano i valori inseriti: modificano soltanto lo stato del form.
  // markAsPristine Indica ad Angular che il campo o il form è pulito, cioè non è stato modificato dall'utente.
  // Se prima l'utente aveva modificato il nome, Angular considerava il campo dirty, con markAsPristine ritorna pristine (pulito)
  // markAsUntouched indica ad Angular che il campo o il form non è ancora stato toccato, cioè l'utente non ci è 
  // ancora entrato o non ha interagito con esso. In questo modo come detto prima non mostrerò lo stato d'errore
  //Quando premi Modifica:
  //1. patchValue() inserisce nel form i dati già presenti nel profilo.
  //2. markAsPristine() comunica ad Angular che quei valori iniziali non sono modifiche dell'utente.
  //3. markAsUntouched() evita che vengano visualizzati subito messaggi di errore relativi a campi non ancora toccati.
  //4. isEditing = true mostra il form di modifica.

  cancelEdit():void{
    this.profileForm.reset();
    this.isEditing = false;
  }

  save(): void {
    if (!this.user || this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      // Se il form non è valido, segnala subito gli errori anche per i campi che l'utente
      // non ha ancora toccato. Ad esempio, potrebbe non aver inserito il name, che
      // essendo obbligatorio risulta invalid secondo il validatore required.
      // Quando preme Save, markAllAsTouched() imposta tutti i campi come touched,
      // permettendo così di visualizzare immediatamente i messaggi di errore nel form.
      return;
    }

    const request: UpdatePersonalProfileRequest = {
      name: this.profileForm.controls.name.value ?? '',
      surname: this.profileForm.controls.surname.value ?? '',
      phoneNumber: this.profileForm.controls.phoneNumber.value ?? null
    };

    this.isSaving = true;

    this.userService.updateMe(request).subscribe({
      next: user => {
        this.user = user;
        this.isEditing = false;
        this.isSaving = false;

        this.snackBar.open('Profile updated successfully', undefined, {
          duration: 3000,
          panelClass: 'snackbar-success'
        });
      },
      error: (err: HttpErrorResponse) => {
        this.isSaving = false;
        this.showError(
          typeof err.error === 'string'
            ? err.error
            : 'Profile update failed.'
        );
      }
    });
  }
}