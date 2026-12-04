/** Polish – end-to-end encryption. Keys are the English text. */
export const plE2E: Record<string, string | string[]> = {
  // Unlock screen
  "That passphrase isn’t right.": "To hasło jest nieprawidłowe.",
  "Unlock your data": "Odblokuj swoje dane",
  "Your Kasa data is end-to-end encrypted. Enter your passphrase to read it on this device.": "Twoje dane w Kasie są szyfrowane end-to-end. Wpisz hasło, aby odczytać je na tym urządzeniu.",
  "Passphrase": "Hasło szyfrowania",
  "Unlocking…": "Odblokowywanie…",
  "Unlock": "Odblokuj",
  "Forgot it?": "Nie pamiętasz?",
  "Sign out": "Wyloguj się",
  "Nobody – including us – can recover encrypted data without the passphrase. You can delete everything that was encrypted and start again; anything saved before encryption was turned on is kept.":
    "Nikt – również my – nie odzyska zaszyfrowanych danych bez hasła. Możesz usunąć wszystko, co zostało zaszyfrowane, i zacząć od nowa; dane zapisane przed włączeniem szyfrowania zostaną zachowane.",
  "Delete encrypted data": "Usuń zaszyfrowane dane",

  // Settings
  "Encryption on – your data is now encrypted": "Szyfrowanie włączone – Twoje dane są teraz zaszyfrowane",
  "Encryption off": "Szyfrowanie wyłączone",
  "End-to-end encryption": "Szyfrowanie end-to-end",
  "On · amounts, names and notes are encrypted on your devices. Only your passphrase can unlock them.":
    "Włączone · kwoty, nazwy i notatki są szyfrowane na Twoich urządzeniach. Odblokuje je tylko Twoje hasło.",
  "Encrypt amounts, names and notes before they leave this device, so only you can read them – not even the people running Kasa.":
    "Szyfruj kwoty, nazwy i notatki, zanim opuszczą to urządzenie – dostęp do nich masz tylko Ty, nie mają go nawet twórcy Kasy.",
  "Set up encryption": "Skonfiguruj szyfrowanie",
  "Encryption needs a one-off database update (supabase/migrations/008_encryption.sql).": "Szyfrowanie wymaga jednorazowej aktualizacji bazy danych (supabase/migrations/008_encryption.sql).",
  "Dates, categories and invoice numbers stay readable so the app can sort them. Everything else you enter is encrypted. You’ll need the passphrase on each new device.":
    "Daty, kategorie i numery faktur pozostają czytelne, aby aplikacja mogła je sortować. Wszystko inne jest szyfrowane. Na każdym nowym urządzeniu potrzebne będzie hasło.",
  "Passphrase (at least {0} characters)": "Hasło (co najmniej {0} znaków)",
  "Use at least {0} characters – a few unrelated words works well.": "Użyj co najmniej {0} znaków – dobrze sprawdza się kilka niepowiązanych słów.",
  "Repeat passphrase": "Powtórz hasło",
  "The passphrases don’t match.": "Hasła się nie zgadzają.",
  "I understand that if I forget this passphrase, my encrypted data can’t be recovered by anyone.": "Rozumiem, że jeśli zapomnę to hasło, nikt nie odzyska moich zaszyfrowanych danych.",
  "Encrypting…": "Szyfrowanie…",
  "Turn on encryption": "Włącz szyfrowanie",
  "Lock on this device": "Zablokuj na tym urządzeniu",
  "Your data will be stored without end-to-end encryption again (still private to your account).": "Dane znów będą przechowywane bez szyfrowania end-to-end (nadal widoczne tylko dla Twojego konta).",
  "Decrypting…": "Odszyfrowywanie…",
  "Turn off encryption": "Wyłącz szyfrowanie",
  "Encrypting… {0} of {1}": "Szyfrowanie… {0} z {1}",
  "Decrypting… {0} of {1}": "Odszyfrowywanie… {0} z {1}",
};
