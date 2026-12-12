// Shared helpers for the admin portal. Every query runs as the signed-in admin; the database's
// row level security (supabase/admin.sql) is what actually allows or refuses each change.
import { supabase } from '../lib/supabase'

export const db = supabase

// Runs a Supabase query and throws its error, so callers can use try/catch.
export async function run(query) {
  const { data, error, count } = await query
  if (error) throw new Error(error.message)
  return count != null ? { data, count } : data
}

export const inr = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN')
export const when = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—')
export const day = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')
export const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90)
// Text that is safe inside a PostgREST or() filter.
export const safeTerm = (s) => s.replace(/[,()*%\\]/g, ' ').trim()

export const ORDER_STATUSES = ['Awaiting payment', 'Placed', 'Legit check', 'Shipped', 'Delivered', 'Cancelled']
export const PAY_STATUSES = [['unpaid', 'Unpaid'], ['paid', 'Paid'], ['advance_paid', 'Advance paid (COD)'], ['failed', 'Failed'], ['refunded', 'Refunded']]
export const payLabel = (s) => PAY_STATUSES.find((p) => p[0] === s)?.[1] || s
export const PAID = ['paid', 'advance_paid']
export const CATEGORIES = ['Lifestyle', 'Running', 'Hi-Tops', 'Basketball', 'Retro Runner', 'Training', 'Slides', 'Luxury']
export const TAGS = [['bestseller', 'Best seller'], ['new', 'New drop'], ['hype', 'Grail / hype']]

// Listing price = the cheapest size in stock (or the cheapest size, if all are sold out).
export function priceOf(sizes) {
  const open = sizes.filter((z) => z.ok)
  const pool = open.length ? open : sizes
  if (!pool.length) return { price: 0, mrp: 0 }
  const c = pool.reduce((a, b) => (b.p < a.p ? b : a))
  return { price: c.p, mrp: Math.max(c.m || 0, c.p) }
}

export async function uploadImage(file) {
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) throw new Error(`${file.name}: use JPG, PNG, WebP or AVIF`)
  if (file.size > 8 * 1024 * 1024) throw new Error(`${file.name} is over 8 MB`)
  const ext = file.type.split('/')[1].replace('jpeg', 'jpg')
  const path = `${new Date().toISOString().slice(0, 10)}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await db.storage.from('product-images').upload(path, file, { cacheControl: '31536000', contentType: file.type })
  if (error) throw new Error(error.message)
  return db.storage.from('product-images').getPublicUrl(path).data.publicUrl
}

export function downloadCsv(name, rows) {
  if (!rows.length) return
  const cols = Object.keys(rows[0])
  const cell = (v) => {
    const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
    // Leading = + - @ would run as a formula in Excel.
    const t = /^[=+\-@]/.test(s) ? `'${s}` : s
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
  }
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' }))
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// Small status pill colours.
export const tone = (s) =>
  ({ paid: 'ok', advance_paid: 'ok', Delivered: 'ok', Shipped: 'info', 'Legit check': 'info', Placed: 'info', unpaid: 'warn', 'Awaiting payment': 'warn', failed: 'bad', Cancelled: 'bad', refunded: 'mute' })[s] || 'mute'
