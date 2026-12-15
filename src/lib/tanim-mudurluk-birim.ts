export type MudurlukBirimYerleskeSecenek = {
  id: number
  yerleske_adi: string
}

export type MudurlukBirimMudurlukSecenek = {
  id: number
  mudurluk_adi: string
  yerleskeler: MudurlukBirimYerleskeSecenek[]
}

export type MudurlukBirimListeSatir = {
  id: number
  birim_adi: string
  mudurluk_id: number
  mudurluk_adi: string
  yerleske_adlari: string
  yerleske_adresi_idler: number[]
  created_at: string
}
