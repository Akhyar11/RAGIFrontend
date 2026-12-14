---
name: sidebar-menu-grouping
description: Wajib dibaca saat mengubah Sidebar atau tampilan menu. Menjelaskan judul kelompok (section) di atas grup menu.
---

# Standar Kelompok Menu Sidebar

Tiga tingkat: **Kelompok** (`menu.section`) → **Grup menu** → **Sub menu**.

1. Judul kelompok dirender dari `menu.section` (data backend), bukan daftar hardcoded di frontend.
2. Judul kelompok **tidak bisa diklik**: elemen teks (`.sidebar-section-title`), bukan tombol atau tautan.
3. Judul hanya muncul bila ada grup yang tampil di bawahnya, termasuk saat pencarian menu.
4. Warna mengikuti `--module-primary`.
5. Menu tanpa `section` (modul lain) tampil seperti biasa.
6. Jangan mengelompokkan atau menyaring menu per role di frontend; susunan dan hak akses berasal dari backend (lihat skill backend `menu_grouping_standard`).
