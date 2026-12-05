// Memuat modul Node.js tanpa bergantung pada deklarasi tipe Node.
declare const require: (id: string) => any;
const readline = require("readline");
const { stdin: input, stdout: output } = require("process");

// Membuat interface terminal
const rl = readline.createInterface({ input, output });

// ============================================================
// BAGIAN 1: TIPE DATA, KONSTANTA, DAN DATA AWAL (SEED)
// ============================================================

// Struktur data untuk paket WiFi
interface Paket {
    kode: string;       // kode pilihan paket (1-5)
    nama: string;       // nama paket
    kecepatan: number;  // kecepatan dalam Mbps
    batas: number;      // batas maksimal perangkat
    harga: number;      // harga paket per bulan
}

// Struktur data untuk pelanggan beserta tagihannya
interface Pelanggan {
    id: string;                      // ID unik pelanggan
    nama: string;                    // nama pelanggan
    bulan: string;                   // bulan tagihan
    perangkat: number;               // jumlah perangkat
    paket: Paket;                    // paket yang dipilih
    status: "Lunas" | "Belum Lunas"; // status pembayaran
    denda: number;                   // denda keterlambatan
    total: number;                   // total tagihan yang dibayar
    metode: string;                  // metode pembayaran
}

// Daftar paket WiFi (nilai tetap, jadi memakai const)
const DAFTAR_PAKET: Paket[] = [
    { kode: "1", nama: "STAR",     kecepatan: 50, batas: 12, harga: 280000 },
    { kode: "2", nama: "PLATINUM", kecepatan: 30, batas: 10, harga: 220000 },
    { kode: "3", nama: "GRAND",    kecepatan: 20, batas: 8,  harga: 200000 },
    { kode: "4", nama: "GOLD",     kecepatan: 15, batas: 6,  harga: 150000 },
    { kode: "5", nama: "SILVER",   kecepatan: 10, batas: 4,  harga: 120000 }
];

// Ketentuan biaya (nilai tetap)
const BIAYA_ADMIN: number = 0;            // biaya admin per transaksi
const TARIF_DENDA_PER_HARI: number = 5000; // denda per hari keterlambatan

// Data awal pelanggan (seed minimal 5 data)
const dataPelanggan: Pelanggan[] = [
    { id: "PLG-001", nama: "Budi Santoso", bulan: "November", perangkat: 5, paket: DAFTAR_PAKET[0]!, status: "Belum Lunas", denda: 0, total: 0, metode: "-" },
    { id: "PLG-002", nama: "Siti Aminah",  bulan: "November", perangkat: 3, paket: DAFTAR_PAKET[1]!, status: "Lunas",       denda: 0, total: 220000, metode: "QRIS" },
    { id: "PLG-003", nama: "Andi Wijaya",  bulan: "Oktober",  perangkat: 4, paket: DAFTAR_PAKET[2]!, status: "Belum Lunas", denda: 0, total: 0, metode: "-" },
    { id: "PLG-004", nama: "Dewi Lestari", bulan: "November", perangkat: 2, paket: DAFTAR_PAKET[3]!, status: "Belum Lunas", denda: 0, total: 0, metode: "-" },
    { id: "PLG-005", nama: "Rizky Pratama", bulan: "Oktober", perangkat: 3, paket: DAFTAR_PAKET[4]!, status: "Lunas",       denda: 5000, total: 125000, metode: "Tunai" }
];

// Variabel yang berubah selama program berjalan (memakai let)
let nomorTerakhir: number = 5;     // penghitung untuk membuat ID baru
let jumlahTransaksi: number = 0;   // jumlah transaksi pembayaran yang berhasil

// ============================================================
// BAGIAN 2: FUNGSI BANTU
// ============================================================

// Fungsi untuk menerima input pengguna (mengembalikan string)
async function tanya(pesan: string): Promise<string> {
    return new Promise((resolve) => rl.question(pesan, resolve));
}

// Fungsi untuk mengubah angka menjadi format rupiah (mengembalikan string)
function rupiah(nilai: number): string {
    return "Rp" + nilai.toLocaleString("id-ID");
}

// Fungsi untuk menghitung denda keterlambatan (mengembalikan hasil hitung)
function hitungDenda(harga: number, hariTelat: number): number {
    // Denda dasar = jumlah hari x tarif per hari (compound *=)
    let denda: number = hariTelat;
    denda *= TARIF_DENDA_PER_HARI;

    // Batas maksimal denda = 20% dari harga paket (compound /=)
    let batasDenda: number = harga;
    batasDenda /= 5;

    // Denda tidak boleh melebihi batas maksimal
    if (denda > batasDenda) {
        denda = batasDenda;
    }
    return denda;
}

// Fungsi untuk menghitung total tagihan = harga + denda + admin (mengembalikan hasil hitung)
function hitungTotal(harga: number, denda: number): number {
    return harga + denda + BIAYA_ADMIN;
}

// Fungsi untuk membuat ID unik otomatis (tanpa parameter, mengembalikan string)
function buatId(): string {
    let idBaru: string = "";
    // Ulangi sampai ID yang dibuat belum dipakai pelanggan lain
    do {
        nomorTerakhir += 1;
        idBaru = "PLG-" + String(nomorTerakhir).padStart(3, "0");
    } while (dataPelanggan.some((p) => p.id === idBaru));
    return idBaru;
}

// Fungsi untuk membaca teks yang tidak boleh kosong
async function bacaTeks(pesan: string): Promise<string> {
    let teks: string = (await tanya(pesan)).trim();
    // Ulangi selama input kosong
    while (teks === "") {
        console.log("Input tidak boleh kosong!");
        teks = (await tanya(pesan)).trim();
    }
    return teks;
}

// Fungsi untuk membaca angka valid (bukan NaN dan tidak negatif)
async function bacaAngka(pesan: string, minimal: number): Promise<number> {
    let angka: number = Number(await tanya(pesan));
    // Ulangi selama bukan angka atau kurang dari minimal
    while (isNaN(angka) || angka < minimal) {
        console.log("Input harus berupa angka minimal " + minimal + "!");
        angka = Number(await tanya(pesan));
    }
    return angka;
}

// Fungsi untuk mencari pelanggan berdasarkan ID (find)
function cariById(id: string): Pelanggan | undefined {
    return dataPelanggan.find((p) => p.id.toLowerCase() === id.trim().toLowerCase());
}

// Fungsi membaca ID unik: boleh diketik sendiri, kosongkan untuk ID otomatis
async function bacaIdUnik(): Promise<string> {
    let id: string = (await tanya("ID pelanggan (Enter = otomatis): ")).trim();
    // Ulangi selama ID yang diketik sudah dipakai pelanggan lain
    while (id !== "" && cariById(id) !== undefined) {
        console.log("ID " + id + " sudah dipakai! Gunakan ID lain.");
        id = (await tanya("ID pelanggan (Enter = otomatis): ")).trim();
    }
    // Jika dikosongkan, buat ID otomatis
    if (id === "") {
        id = buatId();
    }
    return id;
}

// Fungsi untuk menampilkan daftar paket (void, tanpa parameter)
function tampilkanPaket(): void {
    console.log("\n========== DAFTAR PAKET WIFI ==========");
    // Menampilkan setiap paket dengan forEach
    DAFTAR_PAKET.forEach((pk) => {
        console.log(pk.kode + ". " + pk.nama.padEnd(8) + " | " + pk.kecepatan + " Mbps | " +
            rupiah(pk.harga) + " | maks " + pk.batas + " perangkat");
    });
}

// Fungsi untuk menampilkan detail satu pelanggan (void, dengan parameter)
function tampilkanDetail(p: Pelanggan): void {
    console.log("--------------------------------------");
    console.log("ID Pelanggan     :", p.id);
    console.log("Nama Pelanggan   :", p.nama);
    console.log("Bulan            :", p.bulan);
    console.log("Paket            :", p.paket.nama, "(" + p.paket.kecepatan + " Mbps)");
    console.log("Jumlah Perangkat :", p.perangkat);
    console.log("Harga Paket      :", rupiah(p.paket.harga));
    console.log("Status           :", p.status);

    // Denda, total, dan metode hanya ditampilkan jika sudah lunas
    if (p.status === "Lunas") {
        console.log("Denda            :", rupiah(p.denda));
        console.log("Total Dibayar    :", rupiah(p.total));
        console.log("Metode Bayar     :", p.metode);
    }
    console.log("--------------------------------------");
}

// ============================================================
// BAGIAN 3: FITUR CREATE
// ============================================================

async function tambahData(): Promise<void> {
    console.log("\n--- TAMBAH PELANGGAN ---");

    // Memasukkan ID pelanggan
    const id = await bacaIdUnik();

    // Memasukkan data pelanggan (validasi: tidak boleh kosong)
    const nama = await bacaTeks("Nama pelanggan: ");
    const bulan = await bacaTeks("Bulan pembayaran: ");
    const perangkat = await bacaAngka("Jumlah perangkat: ", 1);

    // Meminta pilihan paket
    tampilkanPaket();
    const pilihan = await tanya("Pilih paket (1-5): ");
    const paket = DAFTAR_PAKET.find((pk) => pk.kode === pilihan);

    // Memeriksa paket yang dipilih
    if (paket === undefined) {
        console.log("Pilihan paket tidak tersedia!");
        return;
    }

    // Memeriksa jumlah perangkat terhadap batas paket
    if (perangkat > paket.batas) {
        console.log("Jumlah perangkat tidak sesuai paket!");
        console.log("Maksimal perangkat:", paket.batas);
        return;
    }

    // Konfirmasi data sebelum disimpan
    const konfirmasi = (await tanya("Konfirmasi data? (ya/tidak): ")).toLowerCase();
    const valid: boolean = konfirmasi === "ya";
    if (!valid) {
        console.log("Data tidak dikonfirmasi, penyimpanan dibatalkan.");
        return;
    }

    // Menyimpan data baru ke array dengan push
    const pelangganBaru: Pelanggan = {
       id: id,
        nama: nama,
        bulan: bulan,
        perangkat: perangkat,
        paket: paket,
        status: "Belum Lunas",
        denda: 0,
        total: 0,
        metode: "-"
    };
    dataPelanggan.push(pelangganBaru);
    console.log("Data berhasil ditambahkan dengan ID:", pelangganBaru.id);
}

// ============================================================
// BAGIAN 4: FITUR READ
// ============================================================

// Menampilkan seluruh data pelanggan
function lihatSemua(): void {
    console.log("\n--- DAFTAR SELURUH PELANGGAN ---");

    // Kasus tepi: data masih kosong
    if (dataPelanggan.length === 0) {
        console.log("Data pelanggan masih kosong.");
        return;
    }

    // Header tabel agar rapi di terminal
    console.log("No".padEnd(3) + "| " + "ID".padEnd(8) + "| " + "Nama".padEnd(15) +
        "| " + "Bulan".padEnd(10) + "| " + "Paket".padEnd(9) + "| Status");
    console.log("-".repeat(65));

    // Perulangan for dari indeks 0 sampai data terakhir
    for (let i = 0; i < dataPelanggan.length; i++) {
        const p = dataPelanggan[i];
        if (p === undefined) continue; // lewati jika tidak ada data

        console.log(String(i + 1).padEnd(3) + "| " + p.id.padEnd(8) + "| " +
            p.nama.padEnd(15) + "| " + p.bulan.padEnd(10) + "| " +
            p.paket.nama.padEnd(9) + "| " + p.status);
    }

    console.log("-".repeat(65));
    console.log("Total pelanggan:", dataPelanggan.length);
}

// Menampilkan detail satu pelanggan berdasarkan ID
async function lihatDetail(): Promise<void> {
    console.log("\n--- DETAIL PELANGGAN ---");

    // Kasus tepi: data masih kosong
    if (dataPelanggan.length === 0) {
        console.log("Data pelanggan masih kosong.");
        return;
    }

    // bacaTeks() mengulang input jika kosong
    const id = await bacaTeks("Masukkan ID pelanggan: ");
    const p = cariById(id);

    // Kasus tepi: ID tidak ditemukan
    if (p === undefined) {
        console.log("ID pelanggan tidak ditemukan!");
        return;
    }

    tampilkanDetail(p);
}

// ============================================================
// BAGIAN 5: FITUR UPDATE (PROGRESS 5)
// ============================================================

// Daftar nama bulan yang valid (untuk validasi input bulan baru)
const DAFTAR_BULAN: string[] = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

// Mencari nama bulan resmi dari input (tidak sensitif huruf besar/kecil)
function cariBulan(teks: string): string | undefined {
    return DAFTAR_BULAN.find((b) => b.toLowerCase() === teks.trim().toLowerCase());
}

async function ubahData(): Promise<void> {
    console.log("\n--- UBAH DATA PELANGGAN ---");

    // Kasus tepi: data masih kosong
    if (dataPelanggan.length === 0) {
        console.log("Data pelanggan masih kosong.");
        return;
    }

    // Mencari data berdasarkan ID
    const id = await bacaTeks("Masukkan ID pelanggan: ");
    const p = cariById(id);

    // Kasus tepi: ID tidak ditemukan
    if (p === undefined) {
        console.log("ID pelanggan tidak ditemukan! Tidak ada data yang diubah.");
        return;
    }

    // Menampilkan nilai lama terlebih dahulu
    console.log("Data saat ini:");
    tampilkanDetail(p);
    console.log("(Tekan Enter untuk melewati kolom yang tidak ingin diubah)");

    // Menyimpan nilai lama untuk ringkasan perubahan
    const namaLama: string = p.nama;
    const bulanLama: string = p.bulan;
    const paketLama: Paket = p.paket;
    const perangkatLama: number = p.perangkat;

    // 1) Nama: kosong = dilewati, jika diisi minimal 3 karakter dan bukan angka saja
    let namaBaru: string = (await tanya("Nama baru [" + p.nama + "]: ")).trim();
    while (namaBaru !== "" && (namaBaru.length < 3 || !isNaN(Number(namaBaru)))) {
        console.log("Nama minimal 3 karakter dan tidak boleh berupa angka saja!");
        namaBaru = (await tanya("Nama baru [" + p.nama + "]: ")).trim();
    }
    if (namaBaru !== "") {
        p.nama = namaBaru;
    }

    // 2) Bulan: kosong = dilewati, jika diisi harus nama bulan yang valid
    let bulanBaru: string = (await tanya("Bulan baru [" + p.bulan + "]: ")).trim();
    while (bulanBaru !== "" && cariBulan(bulanBaru) === undefined) {
        console.log("Nama bulan tidak valid! Contoh: Januari, Februari, ... Desember.");
        bulanBaru = (await tanya("Bulan baru [" + p.bulan + "]: ")).trim();
    }
    if (bulanBaru !== "") {
        p.bulan = cariBulan(bulanBaru) ?? p.bulan;
    }

    // 3) Paket: kosong = dilewati, tidak boleh diubah jika tagihan sudah lunas
    if (p.status === "Lunas") {
        console.log("Tagihan sudah lunas, paket tidak dapat diubah.");
    } else {
        tampilkanPaket();
        let paketBaru: string = (await tanya("Paket baru (1-5) [" + p.paket.nama + "]: ")).trim();
        let pk: Paket | undefined = DAFTAR_PAKET.find((x) => x.kode === paketBaru);
        while (paketBaru !== "" && pk === undefined) {
            console.log("Pilihan paket tidak tersedia! Pilih 1-5.");
            paketBaru = (await tanya("Paket baru (1-5) [" + p.paket.nama + "]: ")).trim();
            pk = DAFTAR_PAKET.find((x) => x.kode === paketBaru);
        }
        if (pk !== undefined) {
            p.paket = pk;
        }
    }

    // 4) Jumlah perangkat: harus bilangan bulat 1 sampai batas paket
    const batas: number = p.paket.batas;
    const wajibIsi: boolean = p.perangkat > batas; // perangkat lama melebihi batas paket baru
    if (wajibIsi) {
        console.log("Perangkat saat ini (" + p.perangkat + ") melebihi batas paket " +
            p.paket.nama + " (" + batas + "), wajib diisi ulang.");
    }

    let selesai: boolean = false;
    while (!selesai) {
        const masukan: string = (await tanya("Jumlah perangkat baru [" + p.perangkat + "]: ")).trim();
        if (masukan === "" && !wajibIsi) {
            selesai = true; // dilewati
        } else if (masukan === "") {
            console.log("Kolom ini wajib diisi karena melebihi batas paket!");
        } else {
            const angka: number = Number(masukan);
            if (isNaN(angka) || !Number.isInteger(angka) || angka < 1 || angka > batas) {
                console.log("Jumlah perangkat harus bilangan bulat 1 sampai " + batas + "!");
            } else {
                p.perangkat = angka;
                selesai = true;
            }
        }
    }

    // Ringkasan perubahan (nilai lama -> nilai baru)
    let jumlahUbah: number = 0;
    console.log("\nRingkasan perubahan:");
    if (p.nama !== namaLama) {
        console.log("- Nama      : " + namaLama + " -> " + p.nama);
        jumlahUbah += 1;
    }
    if (p.bulan !== bulanLama) {
        console.log("- Bulan     : " + bulanLama + " -> " + p.bulan);
        jumlahUbah += 1;
    }
    if (p.paket.kode !== paketLama.kode) {
        console.log("- Paket     : " + paketLama.nama + " -> " + p.paket.nama);
        jumlahUbah += 1;
    }
    if (p.perangkat !== perangkatLama) {
        console.log("- Perangkat : " + perangkatLama + " -> " + p.perangkat);
        jumlahUbah += 1;
    }

    if (jumlahUbah === 0) {
        console.log("Tidak ada data yang diubah.");
    } else {
        console.log("Data berhasil diperbarui (" + jumlahUbah + " kolom diubah).");
    }
}

// ============================================================
// BAGIAN 6: FITUR DELETE (PROGRESS 5)
// ============================================================

// Membaca konfirmasi Y/N, diulang sampai jawaban valid (true = Y, false = N)
async function bacaYN(pesan: string): Promise<boolean> {
    let jawab: string = (await tanya(pesan)).trim().toUpperCase();
    while (jawab !== "Y" && jawab !== "N") {
        console.log("Masukkan Y atau N saja!");
        jawab = (await tanya(pesan)).trim().toUpperCase();
    }
    return jawab === "Y";
}

async function hapusData(): Promise<void> {
    console.log("\n--- HAPUS PELANGGAN ---");

    // Kasus tepi: data masih kosong
    if (dataPelanggan.length === 0) {
        console.log("Data pelanggan masih kosong, tidak ada yang bisa dihapus.");
        return;
    }

    // Mencari posisi data berdasarkan ID
    const id = await bacaTeks("Masukkan ID pelanggan: ");
    const index = dataPelanggan.findIndex((p) => p.id.toLowerCase() === id.toLowerCase());

    // Kasus tepi: ID tidak ditemukan
    if (index === -1) {
        console.log("ID pelanggan " + id + " tidak ditemukan! Tidak ada data yang dihapus.");
        return;
    }

    const p = dataPelanggan[index];
    if (p === undefined) return; // pengaman tambahan

    // Menampilkan data yang akan dihapus
    console.log("Data yang akan dihapus:");
    tampilkanDetail(p);
    if (p.status === "Belum Lunas") {
        console.log("PERINGATAN: tagihan pelanggan ini belum lunas!");
    }

    // Konfirmasi (Y/N) sebelum menghapus
    const yakin: boolean = await bacaYN("Yakin hapus " + p.nama + "? (Y/N): ");
    if (yakin) {
        dataPelanggan.splice(index, 1); // menghapus data dari array (array tetap konsisten)
        console.log("Data " + p.id + " (" + p.nama + ") berhasil dihapus.");

        // Menampilkan kondisi data setelah penghapusan (filter untuk menghitung belum lunas)
        const belumLunas = dataPelanggan.filter((x) => x.status === "Belum Lunas");
        console.log("Sisa pelanggan:", dataPelanggan.length, "| Belum lunas:", belumLunas.length);
        if (dataPelanggan.length === 0) {
            console.log("Seluruh data pelanggan sudah terhapus.");
        }
    } else {
        console.log("Penghapusan dibatalkan.");
    }
}


// ============================================================
// BAGIAN 7: FITUR SEARCH 
// ============================================================

// Pilihan filter status pada pencarian
type FilterStatus = "Semua" | "Lunas" | "Belum Lunas";

// Kontrak data pencarian: dipakai bersama oleh 7A, 7B, dan 7C
interface FilterPencarian {
    kataKunci: string;      // kata kunci (nama/ID/bulan)
    status: FilterStatus;   // filter 1: status pembayaran
    kodePaket: string;      // filter 2: kategori paket ("" = semua paket)
    hargaMin: number;       // filter 3: batas bawah harga paket
    hargaMax: number;       // filter 3: batas atas harga paket (Infinity = tanpa batas)
}

// ---------- 7A. INPUT FILTER (Collaborator 1) ----------
// ===== feature/search-input (Collaborator 1) =====
// Tempel di bawah banner '7A. INPUT FILTER'. Tidak mengubah bagian lain.

// Membaca kata kunci pencarian (tidak boleh kosong)
async function bacaKataKunci(): Promise<string> {
    return await bacaTeks("Kata kunci (nama/ID/bulan): ");
}

// Memilih filter status (SWITCH), Enter = Semua, diulang sampai valid
async function pilihFilterStatus(): Promise<FilterStatus> {
    console.log("\nFilter status: 1. Semua  2. Lunas  3. Belum Lunas");
    let hasil: FilterStatus | undefined = undefined;

    while (hasil === undefined) {
        const pilih: string = (await tanya("Pilih filter status (1-3, Enter = Semua): ")).trim();
        switch (pilih) {
            case "":
            case "1":
                hasil = "Semua";
                break;
            case "2":
                hasil = "Lunas";
                break;
            case "3":
                hasil = "Belum Lunas";
                break;
            default:
                console.log("Pilihan tidak valid! Pilih 1-3.");
                break;
        }
    }
    return hasil;
}

// Memilih filter kategori paket, Enter = semua paket ("" dikembalikan)
async function pilihFilterPaket(): Promise<string> {
    tampilkanPaket();
    let kode: string = (await tanya("Filter paket (1-5, Enter = semua paket): ")).trim();

    // Ulangi selama diisi tetapi kode paket tidak ada
    while (kode !== "" && !DAFTAR_PAKET.some((pk) => pk.kode === kode)) {
        console.log("Pilihan paket tidak tersedia! Pilih 1-5 atau Enter.");
        kode = (await tanya("Filter paket (1-5, Enter = semua paket): ")).trim();
    }
    return kode;
}

// Membaca angka opsional: Enter = undefined (dilewati), diulang jika tidak valid
async function bacaAngkaOpsional(pesan: string): Promise<number | undefined> {
    let masukan: string = (await tanya(pesan)).trim();
    let angka: number = Number(masukan);

    while (masukan !== "" && (isNaN(angka) || angka < 0)) {
        console.log("Input harus berupa angka minimal 0 atau kosongkan dengan Enter!");
        masukan = (await tanya(pesan)).trim();
        angka = Number(masukan);
    }
    return masukan === "" ? undefined : angka;
}

// Membaca rentang harga paket (min dan max), Enter = tanpa batas
async function bacaRentangHarga(): Promise<{ min: number; max: number }> {
    let min: number = 0;
    let max: number = Infinity;
    let valid: boolean = false;

    // Ulangi sampai batas atas tidak lebih kecil dari batas bawah
    do {
        min = (await bacaAngkaOpsional("Harga paket minimal Rp (Enter = tanpa batas): ")) ?? 0;
        max = (await bacaAngkaOpsional("Harga paket maksimal Rp (Enter = tanpa batas): ")) ?? Infinity;

        if (max < min) {
            console.log("Harga maksimal tidak boleh lebih kecil dari harga minimal!");
        } else {
            valid = true;
        }
    } while (!valid);

    return { min: min, max: max };
}

// Menggabungkan seluruh input menjadi satu objek filter
async function bacaFilter(): Promise<FilterPencarian> {
    const kataKunci: string = await bacaKataKunci();
    const status: FilterStatus = await pilihFilterStatus();
    const kodePaket: string = await pilihFilterPaket();
    const rentang = await bacaRentangHarga();

    return {
        kataKunci: kataKunci,
        status: status,
        kodePaket: kodePaket,
        hargaMin: rentang.min,
        hargaMax: rentang.max
    };
}

// ---------- 7B. LOGIKA PENCARIAN (Collaborator 2) ----------
// ===== BRANCH feature/search-logic (Collaborator 2) =====
// Tempel di bawah banner '7B. LOGIKA PENCARIAN'. Tidak mengubah bagian lain.

// Menyeragamkan teks: hapus spasi pinggir dan jadikan huruf kecil
function normalisasi(teks: string): string {
    return teks.trim().toLowerCase();
}

// Cocok jika kata kunci ada di nama, ID, atau bulan (tidak sensitif huruf besar/kecil)
function cocokKataKunci(p: Pelanggan, kataKunci: string): boolean {
    const kata: string = normalisasi(kataKunci);
    return normalisasi(p.nama).includes(kata) ||
        normalisasi(p.id).includes(kata) ||
        normalisasi(p.bulan).includes(kata);
}

// Filter status: "Semua" berarti tidak menyaring
function cocokStatus(p: Pelanggan, status: FilterStatus): boolean {
    return status === "Semua" || p.status === status;
}

// Filter kategori paket: "" berarti semua paket
function cocokPaket(p: Pelanggan, kodePaket: string): boolean {
    return kodePaket === "" || p.paket.kode === kodePaket;
}

// Filter rentang harga paket (min <= harga <= max)
function cocokRentang(p: Pelanggan, hargaMin: number, hargaMax: number): boolean {
    return p.paket.harga >= hargaMin && p.paket.harga <= hargaMax;
}

// Mencari pelanggan: seluruh syarat harus terpenuhi (operator logika &&)
function cariPelanggan(filter: FilterPencarian): Pelanggan[] {
    return dataPelanggan.filter((p) =>
        cocokKataKunci(p, filter.kataKunci) &&
        cocokStatus(p, filter.status) &&
        cocokPaket(p, filter.kodePaket) &&
        cocokRentang(p, filter.hargaMin, filter.hargaMax)
    );
}

// ---------- 7C. TAMPILAN HASIL & cariData (Collaborator 3) ----------
// Membuat teks ringkasan filter yang sedang dipakai
function deskripsiFilter(filter: FilterPencarian): string {
    const paket: Paket | undefined = DAFTAR_PAKET.find((pk) => pk.kode === filter.kodePaket);
    const namaPaket: string = paket === undefined ? "Semua" : paket.nama;
    const batasAtas: string = filter.hargaMax === Infinity ? "tanpa batas" : rupiah(filter.hargaMax);

    return "Status: " + filter.status + " | Paket: " + namaPaket +
        " | Harga: " + rupiah(filter.hargaMin) + " - " + batasAtas;
}

// Menampilkan hasil pencarian: jumlah hasil, tabel, atau pesan jika nihil
function tampilkanHasilCari(hasil: Pelanggan[], filter: FilterPencarian): void {
    console.log("\nKata kunci: \"" + filter.kataKunci + "\"");
    console.log(deskripsiFilter(filter));

    // Kasus nihil: tidak ada data yang cocok
    if (hasil.length === 0) {
        console.log("Data tidak ditemukan. Coba kata kunci lain atau longgarkan filter.");
        return;
    }

    console.log("Ditemukan " + hasil.length + " data:");
    console.log("No".padEnd(3) + "| " + "ID".padEnd(8) + "| " + "Nama".padEnd(15) +
        "| " + "Bulan".padEnd(10) + "| " + "Paket".padEnd(9) + "| Status");
    console.log("-".repeat(65));

    // Perulangan for...of untuk menampilkan setiap hasil
    let nomor: number = 1;
    for (const p of hasil) {
        console.log(String(nomor).padEnd(3) + "| " + p.id.padEnd(8) + "| " +
            p.nama.padEnd(15) + "| " + p.bulan.padEnd(10) + "| " +
            p.paket.nama.padEnd(9) + "| " + p.status);
        nomor += 1;
    }
    console.log("-".repeat(65));

    // Ringkasan jumlah per status memakai filter
    const lunas: number = hasil.filter((p) => p.status === "Lunas").length;
    console.log("Lunas:", lunas, "| Belum lunas:", hasil.length - lunas);
}

async function cariData(): Promise<void> {
    console.log("\n--- CARI PELANGGAN ---");
    const kataKunci = (await bacaTeks("Kata kunci (nama/ID/bulan): ")).toLowerCase();

    // Memilih filter status
    console.log("Filter status: 1. Semua  2. Lunas  3. Belum Lunas");
    const pilihFilter = await tanya("Pilih filter (1-3): ");

    // SWITCH: menentukan filter status berdasarkan pilihan
    let filterStatus: string = "";
    switch (pilihFilter) {
        case "1":
            filterStatus = "Semua";
            break;
        case "2":
            filterStatus = "Lunas";
            break;
        case "3":
            filterStatus = "Belum Lunas";
            break;
        default:
            filterStatus = "Semua";
            console.log("Pilihan tidak valid, memakai filter Semua.");
            break;
    }

    // Mencari data (tidak sensitif huruf besar/kecil) dengan filter
    const hasil = dataPelanggan.filter((p) => {
        const cocokKata = p.nama.toLowerCase().includes(kataKunci) ||
            p.id.toLowerCase().includes(kataKunci) ||
            p.bulan.toLowerCase().includes(kataKunci);
        const cocokStatus = filterStatus === "Semua" || p.status === filterStatus;
        return cocokKata && cocokStatus;
    });

    // Menampilkan jumlah hasil atau pesan tidak ditemukan
    if (hasil.length === 0) {
        console.log("Data tidak ditemukan.");
    } else {
        console.log("Ditemukan " + hasil.length + " data:");
        // Menampilkan hasil dengan for...of
        for (const p of hasil) {
            console.log("- " + p.id + " | " + p.nama + " | " + p.bulan + " | " + p.paket.nama + " | " + p.status);
        }
    }
}


// ============================================================
// BAGIAN 8: FITUR BAYAR TAGIHAN (DENDA DAN TOTAL)
// ============================================================

async function bayarTagihan(): Promise<void> {
    console.log("\n--- BAYAR TAGIHAN ---");
    const id = await bacaTeks("Masukkan ID pelanggan: ");
    const p = cariById(id);

    // Pesan jika ID tidak ditemukan
    if (p === undefined) {
        console.log("ID pelanggan tidak ditemukan!");
        return;
    }

    // Pesan jika tagihan sudah lunas
    if (p.status === "Lunas") {
        console.log("Tagihan pelanggan ini sudah lunas.");
        return;
    }

    // Menghitung denda dan total tagihan
    console.log("Pelanggan:", p.nama, "| Paket:", p.paket.nama, "| Bulan:", p.bulan);
    const hariTelat = await bacaAngka("Jumlah hari keterlambatan (0 jika tepat waktu): ", 0);
    const denda = hitungDenda(p.paket.harga, hariTelat);
    const total = hitungTotal(p.paket.harga, denda);

    console.log("Harga Paket   :", rupiah(p.paket.harga));
    console.log("Denda         :", rupiah(denda), "(" + hariTelat + " hari)");
    console.log("Biaya Admin   :", rupiah(BIAYA_ADMIN));
    console.log("Total Tagihan :", rupiah(total));

    // Menampilkan pilihan metode pembayaran
    console.log("\n1. Transfer Bank");
    console.log("2. QRIS");
    console.log("3. Tunai");
    const pilihBayar = await tanya("Pilih pembayaran (1-3): ");

    // SWITCH: menentukan metode pembayaran
    let metode: string = "";
    switch (pilihBayar) {
        case "1":
            metode = "Transfer Bank";
            break;
        case "2":
            metode = "QRIS";
            break;
        case "3":
            metode = "Tunai";
            break;
        default:
            metode = "Tidak tersedia";
            break;
    }

    // IF tingkat 1: memeriksa metode pembayaran
    if (metode !== "Tidak tersedia") {
        const bayar = await bacaAngka("Nominal pembayaran: Rp", 1);

        // IF tingkat 2: nominal harus kelipatan Rp1.000 (operator %)
        if (bayar % 1000 === 0) {

            // IF tingkat 3: memeriksa kecukupan uang pembayaran
            if (bayar >= total) {
                const kembali = bayar - total;

                // Menyimpan hasil pembayaran ke data pelanggan
                p.status = "Lunas";
                p.denda = denda;
                p.total = total;
                p.metode = metode;
                jumlahTransaksi += 1;

                // Menampilkan struk pembayaran
                console.log("\n========== STRUK PEMBAYARAN ==========");
                console.log("JOELENT NETWORK");
                console.log("--------------------------------------");
                console.log("ID Pelanggan   :", p.id);
                console.log("Nama Pelanggan :", p.nama);
                console.log("Bulan          :", p.bulan);
                console.log("Paket          :", p.paket.nama, "(" + p.paket.kecepatan + " Mbps)");
                console.log("Harga Paket    :", rupiah(p.paket.harga));
                console.log("Denda          :", rupiah(denda));
                console.log("Biaya Admin    :", rupiah(BIAYA_ADMIN));
                console.log("Total Tagihan  :", rupiah(total));
                console.log("Metode Bayar   :", metode);
                console.log("Uang Dibayar   :", rupiah(bayar));
                console.log("Kembalian      :", rupiah(kembali));
                console.log("Status         : BERHASIL");
                console.log("Jumlah Transaksi:", jumlahTransaksi);
                console.log("======================================");
                console.log("Terima kasih telah menggunakan WiFi kami!");
            } else {
                // Menghitung kekurangan pembayaran (compound -=)
                let kurang: number = total;
                kurang -= bayar;
                console.log("Status: GAGAL. Uang kurang", rupiah(kurang));
            }
        } else {
            console.log("Nominal harus kelipatan Rp1.000!");
        }
    } else {
        console.log("Metode pembayaran tidak tersedia!");
    }
}

// ============================================================
// BAGIAN 9: MENU UTAMA
// ============================================================

function tampilkanMenu(): void {
    console.log("\n========== MENU UTAMA ==========");
    console.log("1. Tambah pelanggan");
    console.log("2. Lihat semua pelanggan");
    console.log("3. Lihat detail pelanggan");
    console.log("4. Ubah data pelanggan");
    console.log("5. Hapus pelanggan");
    console.log("6. Cari pelanggan");
    console.log("7. Bayar tagihan");
    console.log("0. Keluar");
    console.log("================================");
}

async function main(): Promise<void> {
    let keluar: boolean = false; // penanda untuk menghentikan perulangan menu

    // Perulangan menu sampai pengguna memilih keluar
    while (!keluar) {
        tampilkanMenu();
        const pilihan = (await tanya("Pilih menu (0-7): ")).trim();

        // SWITCH: menjalankan fitur sesuai pilihan menu
        switch (pilihan) {
            case "1":
                await tambahData();
                break;
            case "2":
                lihatSemua();
                break;
            case "3":
                await lihatDetail();
                break;
            case "4":
                await ubahData();
                break;
            case "5":
                await hapusData();
                break;
            case "6":
                await cariData();
                break;
            case "7":
                await bayarTagihan();
                break;
            case "0":
                keluar = true;
                console.log("Terima kasih, program selesai.");
                break;
            default:
                // Menangani input menu yang tidak valid
                console.log("Pilihan menu tidak valid! Masukkan angka 0-7.");
                break;
        }
    }
}

// Menjalankan program dan menangani kesalahan
main()
    .catch((error) => console.error("Terjadi kesalahan:", error))
    .finally(() => rl.close());