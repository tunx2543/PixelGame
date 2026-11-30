'use client'

import { auth as firebaseAuth } from '@/lib/firebase/client'
import {
  respondToFriendRequest as respondToFriendRequestFirebase,
  sendFriendRequestByGameUid,
} from '@/lib/firebase/friends'
import {
  publishWorldAnnouncement,
  resolveModerationTarget,
  sendGmModerationDirective,
} from '@/lib/firebase/gm-events'
import {
  cancelTradeFirestore,
  createTradeFirestore,
  sendWhisperFirestore,
  updateTradeOfferFirestore,
} from '@/lib/firebase/mmo-online'
import type { InvItem, SaveData } from './engine'
import { getBotDef, isBotPlayerId } from './player-bots'

export type SocialResult = { ok: boolean; message: string }
export type TradeOfferSnapshot = {
  senderItems: string[]
  recipientItems: string[]
  senderDisplay: InvItem[]
  recipientDisplay: InvItem[]
  senderGold: number
  recipientGold: number
  senderGemItems: string[]
  recipientGemItems: string[]
  senderReady: boolean
  recipientReady: boolean
}
export type TradeUpdate = SocialResult & { offer?: TradeOfferSnapshot; completed?: boolean; saveData?: SaveData }

export async function sendFriendRequest(targetUserId: string): Promise<SocialResult> {
  if (isBotPlayerId(targetUserId)) {
    const { triggerBotSocialReaction } = await import('./engine')
    return triggerBotSocialReaction(targetUserId, 'friend')
  }
  if (!firebaseAuth.currentUser) {
    return { ok: false, message: 'กรุณาเข้าสู่ระบบ Google ก่อนเพิ่มเพื่อนด้วย UID' }
  }
  try {
    const res = await sendFriendRequestByGameUid(targetUserId)
    return { ok: res.ok, message: res.message }
  } catch {
    return { ok: false, message: 'ส่งคำขอเพื่อนไม่สำเร็จ กรุณาตรวจสอบ UID อีกครั้ง' }
  }
}

export async function respondFriendRequest(requesterId: string, decision: 'accepted' | 'declined'): Promise<SocialResult> {
  if (!firebaseAuth.currentUser) {
    return { ok: false, message: 'กรุณาเข้าสู่ระบบ Google ก่อนตอบรับคำขอเพื่อน' }
  }
  try {
    return await respondToFriendRequestFirebase(requesterId, decision)
  } catch {
    return { ok: false, message: 'ตอบกลับคำขอเพื่อนไม่สำเร็จ' }
  }
}

export async function sendWhisper(
  targetUserId: string,
  body: string,
  senderName = 'ผู้กล้า',
  senderGameUid = '1000',
): Promise<SocialResult> {
  const bot = getBotDef(targetUserId)
  if (bot) {
    const text = body.trim().slice(0, 240)
    if (!text) return { ok: false, message: 'พิมพ์ข้อความก่อนส่ง' }
    const { triggerBotWhisperReply } = await import('./engine')
    void triggerBotWhisperReply(bot.userId, text)
    return { ok: true, message: `ส่งกระซิบถึง ${bot.displayName} แล้ว` }
  }
  if (!firebaseAuth.currentUser) {
    return { ok: false, message: 'กรุณาเข้าสู่ระบบ Google ก่อนส่งกระซิบ' }
  }
  const res = await sendWhisperFirestore({
    targetUidOrGameUid: targetUserId,
    senderName,
    senderGameUid,
    body,
  })
  return { ok: res.ok, message: res.message }
}

export async function createTrade(
  targetUserId: string,
  senderName?: string,
  senderGameUid?: string,
): Promise<SocialResult & { tradeId?: string | number }> {
  if (isBotPlayerId(targetUserId)) {
    const { triggerBotSocialReaction } = await import('./engine')
    return triggerBotSocialReaction(targetUserId, 'trade')
  }
  if (!firebaseAuth.currentUser) {
    return { ok: false, message: 'กรุณาเข้าสู่ระบบ Google ก่อนขอแลกเปลี่ยน' }
  }
  const res = await createTradeFirestore({
    targetUidOrGameUid: targetUserId,
    senderName,
    senderGameUid,
  })
  return { ok: res.ok, message: res.message, tradeId: res.tradeId }
}

export async function updateTradeOffer(
  tradeId: string | number,
  itemUids: string[],
  offeredGold: number,
  gemItemIds: string[],
  ready: boolean,
  fullInventory?: InvItem[],
): Promise<TradeUpdate> {
  if (!firebaseAuth.currentUser || typeof tradeId !== 'string') {
    return { ok: false, message: 'กรุณาเข้าสู่ระบบ Google ก่อนทำรายการแลกเปลี่ยน' }
  }
  const selectedItems = (fullInventory ?? []).filter((item) => itemUids.includes(item.uid) && !item.bound)
  const res = await updateTradeOfferFirestore(tradeId, {
    items: selectedItems,
    gold: offeredGold,
    gemItems: gemItemIds,
    ready,
  })
  const s = res.session
  return {
    ok: res.ok,
    message: res.message,
    completed: res.completed,
    offer: s
      ? {
          senderItems: s.senderItems.map((i) => i.uid),
          recipientItems: s.recipientItems.map((i) => i.uid),
          senderDisplay: s.senderItems,
          recipientDisplay: s.recipientItems,
          senderGold: s.senderGold,
          recipientGold: s.recipientGold,
          senderGemItems: s.senderGemItems,
          recipientGemItems: s.recipientGemItems,
          senderReady: s.senderReady,
          recipientReady: s.recipientReady,
        }
      : undefined,
  }
}

export async function cancelTradeRequest(tradeId: string | number): Promise<SocialResult> {
  if (!firebaseAuth.currentUser || typeof tradeId !== 'string') {
    return { ok: false, message: 'ไม่พบห้องแลกเปลี่ยนที่ใช้งานอยู่' }
  }
  return cancelTradeFirestore(tradeId)
}

export async function publishAnnouncement(body: string): Promise<SocialResult> {
  const user = firebaseAuth.currentUser
  if (!user) return { ok: false, message: 'กรุณาเข้าสู่ระบบ Google ก่อน' }
  const { game } = await import('./engine')
  return publishWorldAnnouncement({
    authorName: game.p?.name || user.displayName || 'GM',
    authorGameUid: game.p?.gameUid || '0000',
    body,
  })
}

export async function createBan(targetUserId: string, durationSeconds: number | null, reason: string): Promise<SocialResult> {
  const user = firebaseAuth.currentUser
  if (!user) return { ok: false, message: 'กรุณาเข้าสู่ระบบ Google ก่อน' }
  const { game } = await import('./engine')
  const resolved = await resolveModerationTarget(targetUserId, game.onlinePlayers)
  if (!resolved.target) {
    return { ok: false, message: resolved.error ?? 'ไม่พบบัญชีผู้เล่นเป้าหมาย' }
  }
  const note = durationSeconds && durationSeconds > 0
    ? `${reason.slice(0, 140)} (ระงับสิทธิ์ชั่วคราว ${durationSeconds} วินาที)`
    : `${reason.slice(0, 140)} (ระงับสิทธิ์ถาวร)`
  const res = await sendGmModerationDirective({
    action: 'kick',
    target: resolved.target,
    fromName: game.p?.name || user.displayName || 'GM',
    reason: note,
  })
  return { ok: res.ok, message: res.message }
}
