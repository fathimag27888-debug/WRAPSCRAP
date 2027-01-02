import * as crypto from 'node:crypto';
import { Body, Controller, Get, Module, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards';
import { Booking, Complaint, Notification, PricingRule, WasteMaterial } from '../../database/entities';
import { IntegrationSettingsService } from '../integrations/integration-settings.service';
import { IntegrationsModule } from '../integrations/integrations.module';

interface CatalogMaterial {
  id: string;
  slug: string;
  name: string;
  categoryGroup: string;
  grade: string;
  unit: string;
  ratePerUnitInr: number;
  disposalFeePerUnitInr: number;
  minQty: number;
  maxQty: number;
  co2FactorKg: number;
}

interface BasketSnapshotItem {
  materialId: string;
  name: string;
  slug?: string;
  qty: number;
  unit?: string;
  condition?: string;
  note?: string;
}

interface RawAction {
  type?: string;
  materialId?: string;
  slug?: string;
  name?: string;
  qty?: number;
  condition?: string;
  note?: string;
  reply?: string;
}

interface AssistantResult {
  reply: string;
  actions: any[];
}

function clampQty(value: unknown, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.round(Math.min(100000, n) * 100) / 100;
}

const catalogCache = new Map<string, { at: number; items: CatalogMaterial[] }>();
const CATALOG_TTL_MS = 60_000;

async function loadCatalog(cityCode: string): Promise<CatalogMaterial[]> {
  const code = String(cityCode || 'MYSURU').toUpperCase();
  const hit = catalogCache.get(code);
  if (hit && Date.now() - hit.at < CATALOG_TTL_MS) return hit.items;
  const [materials, rules] = await Promise.all([
    WasteMaterial.find({ where: { isActive: true }, order: { name: 'ASC' } }),
    PricingRule.find({ where: { cityCode: code, isActive: true } }),
  ]);
  const ruleMap = new Map(rules.map((r: any) => [String(r.materialId), r]));
  const items = materials.map((m: any) => {
    const rule = ruleMap.get(String(m.id));
    return {
      id: String(m.id),
      slug: String(m.slug),
      name: String(m.name),
      categoryGroup: String(m.categoryGroup),
      grade: String(m.grade),
      unit: String(m.unit || 'KG'),
      ratePerUnitInr: Number((rule as any)?.ratePerUnitInr ?? m.ratePerUnitInr ?? 0),
      disposalFeePerUnitInr: Number((rule as any)?.disposalFeePerUnitInr ?? m.disposalFeePerUnitInr ?? 0),
      minQty: Number(m.minQty || 1),
      maxQty: Number(m.maxQty || 10000),
      co2FactorKg: Number(m.co2FactorKg || 0),
    };
  });
  catalogCache.set(code, { at: Date.now(), items });
  return items;
}

function materialPayload(base: CatalogMaterial, qty: number, customName?: string) {
  if (customName) {
    const id = `${base.id}::custom:${crypto.randomBytes(3).toString('hex')}`;
    return {
      id,
      slug: base.slug,
      name: customName,
      categoryGroup: base.categoryGroup,
      grade: base.grade,
      unit: base.unit as 'KG' | 'PIECE',
      ratePerUnitInr: base.ratePerUnitInr,
      disposalFeePerUnitInr: base.disposalFeePerUnitInr,
      co2FactorKg: base.co2FactorKg,
      minQty: qty,
      customName,
    };
  }
  return {
    id: base.id,
    slug: base.slug,
    name: base.name,
    categoryGroup: base.categoryGroup,
    grade: base.grade,
    unit: base.unit as 'KG' | 'PIECE',
    ratePerUnitInr: base.ratePerUnitInr,
    disposalFeePerUnitInr: base.disposalFeePerUnitInr,
    co2FactorKg: base.co2FactorKg,
    minQty: qty,
  };
}

function findMaterial(catalog: CatalogMaterial[], raw: RawAction): CatalogMaterial | undefined {
  const slug = String(raw.slug || '').trim().toLowerCase();
  const name = String(raw.name || '').trim().toLowerCase();
  if (slug) {
    const bySlug = catalog.find((m) => m.slug.toLowerCase() === slug);
    if (bySlug) return bySlug;
  }
  if (name) {
    const exact = catalog.find((m) => m.name.toLowerCase() === name);
    if (exact) return exact;
    const partial = catalog.find((m) => name.includes(m.name.toLowerCase()) || m.name.toLowerCase().includes(name));
    if (partial) return partial;
  }
  return undefined;
}

function findBasketItem(basket: BasketSnapshotItem[], raw: RawAction): BasketSnapshotItem | undefined {
  const id = String(raw.materialId || '').trim();
  if (id) {
    const byId = basket.find((i) => i.materialId === id || i.materialId.split('::custom:')[0] === id);
    if (byId) return byId;
  }
  const slug = String(raw.slug || '').trim().toLowerCase();
  if (slug) {
    const bySlug = basket.find((i) => (i.slug || '').toLowerCase() === slug);
    if (bySlug) return bySlug;
  }
  const name = String(raw.name || '').trim().toLowerCase();
  if (name) {
    const byName = basket.find(
      (i) =>
        i.name.toLowerCase() === name ||
        i.name.toLowerCase().includes(name) ||
        name.includes(i.name.toLowerCase()),
    );
    if (byName) return byName;
  }
  return undefined;
}

/** Converts Gemini output into safe, normalized actions that the web client can apply to the basket. */
function normalizeActions(
  rawActions: RawAction[],
  catalog: CatalogMaterial[],
  basket: BasketSnapshotItem[],
): any[] {
  const actions: any[] = [];
  for (const raw of rawActions || []) {
    const type = String(raw?.type || '').toLowerCase().trim();
    if (type === 'clear') {
      if (basket.length > 0) actions.push({ type: 'clear' });
      continue;
    }
    if (type === 'add') {
      const base = findMaterial(catalog, raw);
      if (!base) continue;
      const qty = clampQty(raw.qty, base.minQty);
      const rawName = String(raw.name || '').trim();
      const customName =
        rawName && rawName.toLowerCase() !== base.name.toLowerCase() ? rawName : undefined;
      const material = materialPayload(base, qty, customName);
      const action: any = { type: 'add', material, qty };
      if (raw.condition) action.condition = String(raw.condition).trim().slice(0, 60);
      if (raw.note) action.note = String(raw.note).trim().slice(0, 200);
      actions.push(action);
      continue;
    }
    if (type === 'update') {
      const item = findBasketItem(basket, raw);
      if (!item) continue;
      const action: any = { type: 'update', materialId: item.materialId };
      if (raw.qty !== undefined) action.qty = clampQty(raw.qty, item.qty);
      if (raw.condition) action.condition = String(raw.condition).trim().slice(0, 60);
      if (raw.note !== undefined) action.note = String(raw.note).trim().slice(0, 200);
      if (raw.qty === undefined && !action.condition && raw.note === undefined) continue;
      actions.push(action);
      continue;
    }
    if (type === 'remove') {
      const item = findBasketItem(basket, raw);
      if (item) actions.push({ type: 'remove', materialId: item.materialId });
    }
  }
  return actions;
}

@ApiTags('notifications-support')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1')
export class NotificationsSupportController {
  constructor(private integrations: IntegrationSettingsService) {}

  @Get('notifications')
  async listNotifications(@Req() req: any) {
    const notifications = await Notification.find({
      where: { userId: req.user.sub },
      order: { createdAt: 'DESC' },
      take: 50,
    });
    return { notifications };
  }

  @Post('support/ai-classify')
  classifyWaste(@Body() body: { description?: string; imageUrl?: string }) {
    const text = (body.description || '').toLowerCase();
    let categoryGroup = 'OTHER';
    let recyclability = 'CHECK_WITH_COLLECTOR';
    let guidance = 'Keep dry and segregated for inspection.';

    if (text.includes('paper') || text.includes('cardboard') || text.includes('book')) {
      categoryGroup = 'PAPER';
      recyclability = 'HIGHLY_RECYCLABLE';
      guidance = 'Keep dry and bundle flat; avoid oil stains.';
    } else if (text.includes('bottle') || text.includes('plastic') || text.includes('pet')) {
      categoryGroup = 'PLASTIC';
      recyclability = 'RECYCLABLE';
      guidance = 'Rinse and crush bottles before pickup.';
    } else if (text.includes('copper') || text.includes('iron') || text.includes('aluminium')) {
      categoryGroup = 'METALS';
      recyclability = 'HIGHLY_RECYCLABLE';
      guidance = 'High scrap value; keep separated by metal type.';
    } else if (text.includes('laptop') || text.includes('phone') || text.includes('battery')) {
      categoryGroup = 'ELECTRONIC_WASTE';
      recyclability = 'CERTIFIED_EWASTE_RECYCLING';
      guidance = 'Do not crush batteries; wipe personal data before handover.';
    }

    return {
      isEstimate: true,
      note: 'AI outputs are estimates, not authoritative pricing or safety determinations.',
      categoryGroup,
      recyclability,
      guidance,
    };
  }

  async ruleBasedReply(message: string, userId?: string): Promise<string> {
    const q = (message || '').toLowerCase();
    if (q.includes('booking') || q.includes('status') || q.includes('pickup')) {
      if (userId) {
        try {
          const latest = await Booking.findOne({
            where: { customerId: userId },
            order: { createdAt: 'DESC' },
          });
          if (latest) {
            return `Your latest booking ${latest.bookingRef} is currently ${latest.status.replace(/_/g, ' ')}. Estimated value: ₹${latest.estimatedValueInr}.`;
          }
        } catch {
          // ignore
        }
      }
      return 'You do not have any bookings yet. Head to Book Pickup to schedule one!';
    }
    if (q.includes('price') || q.includes('rate')) {
      return 'Rates vary by city (Mysuru, Bengaluru, Mangaluru) and material grade. Check the Material Pricing page for live ₹/kg rates.';
    }
    return 'I can help you check booking status, explain recycling rates, or escalate a complaint to WRAPSCRAP Support.';
  }

  /** Same reply logic as before, without basket actions. Kept for older clients. */
  async callGemini(message: string, userId?: string): Promise<string> {
    const config = await this.integrations.getConfig();
    if (!config.geminiApiKey) {
      return this.ruleBasedReply(message, userId);
    }

    const systemPrompt =
      'You are WRAPSCRAP AI, a helpful recycling and waste management assistant for the WRAPSCRAP marketplace platform. Answer questions about bookings, rates, recycling guidelines, and sustainability. Keep answers concise and helpful. Do not make up pricing or authoritative determinations. Output only the reply text, no markdown formatting.';

    const payload = {
      contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\nUser message: ${message}` }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
    };

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel || 'gemini-2.5-flash')}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      if (res.ok && data?.candidates?.[0]?.content?.parts?.[0]?.text) {
        return data.candidates[0].content.parts[0].text.trim();
      }
      return this.ruleBasedReply(message, userId);
    } catch (err) {
      console.error('Gemini API error:', err);
      return this.ruleBasedReply(message, userId);
    }
  }

  /** Fallback concierge when Gemini is not configured or fails. Understands simple basket commands. */
  async fallbackConcierge(
    message: string,
    catalog: CatalogMaterial[],
    basket: BasketSnapshotItem[],
    userId?: string,
  ): Promise<AssistantResult> {
    const q = String(message || '').toLowerCase();
    const actions: any[] = [];
    const matched = catalog
      .filter((m) => {
        const name = m.name.toLowerCase();
        const slugWords = m.slug.replace(/-/g, ' ');
        return q.includes(name) || q.includes(slugWords);
      })
      .sort((a, b) => b.name.length - a.name.length);

    if (/\b(clear|empty|remove all|delete all)\b/.test(q)) {
      if (basket.length > 0) actions.push({ type: 'clear' });
      return {
        reply: basket.length > 0 ? 'I cleared your pickup basket.' : 'Your pickup basket is already empty.',
        actions,
      };
    }

    const qtyMatch = q.match(/(\d+(?:\.\d+)?)\s*(kg|kgs|kilo|kilos|piece|pieces|pcs)?/);
    const parsedQty = qtyMatch ? Number(qtyMatch[1]) : undefined;

    if (matched.length > 0) {
      const base = matched[0];
      const isRemove = /\b(remove|delete|take out|drop)\b/.test(q);
      const isUpdate = /\b(change|update|set|make|reduce|increase|to)\b/.test(q) && !/\badd\b/.test(q);
      if (isRemove) {
        const item = basket.find(
          (i) => (i.slug || '').toLowerCase() === base.slug || i.name.toLowerCase() === base.name.toLowerCase(),
        );
        if (item) {
          actions.push({ type: 'remove', materialId: item.materialId });
          return { reply: `I removed ${item.name} from your basket.`, actions };
        }
        return { reply: `I could not find ${base.name} in your basket.`, actions };
      }
      if (isUpdate) {
        const item = basket.find(
          (i) => (i.slug || '').toLowerCase() === base.slug || i.name.toLowerCase() === base.name.toLowerCase(),
        );
        if (item && parsedQty !== undefined && parsedQty > 0) {
          actions.push({ type: 'update', materialId: item.materialId, qty: parsedQty });
          return {
            reply: `I updated ${item.name} to ${parsedQty} ${String(item.unit || base.unit).toLowerCase()} in your basket.`,
            actions,
          };
        }
        return { reply: 'Tell me the material and the new quantity.', actions };
      }
      const qty = clampQty(parsedQty, base.minQty);
      const equipmentCondition = /\b(poor|damaged|broken)\b/.test(q)
        ? 'Needs inspection'
        : /\b(fair|average)\b/.test(q)
          ? 'Fair'
          : 'Good';
      actions.push({
        type: 'add',
        material: materialPayload(base, qty),
        qty,
        condition: equipmentCondition,
      });
      return {
        reply: `I added ${qty} ${base.unit.toLowerCase()} of ${base.name} to your basket. Estimated value: ₹${Math.round(qty * base.ratePerUnitInr * 100) / 100}. Open your basket to check out.`,
        actions,
      };
    }

    if (matched.length === 0 && /\b(add|include|basket|put)\b/.test(q)) {
      return {
        reply:
          'I can add materials to your basket. Try: "Add 5 kg newspaper" or "Add 2 old laptops". You can also ask about rates and pickup status.',
        actions,
      };
    }

    return { reply: await this.defaultHelpReply(message, userId), actions };
  }

  async defaultHelpReply(message: string, userId?: string): Promise<string> {
    return this.ruleBasedReply(message, userId);
  }

  async concierge(
    message: string,
    options: {
      cityCode?: string;
      history?: Array<{ role?: string; content?: string; text?: string }>;
      basket?: BasketSnapshotItem[];
      userId?: string;
    },
  ): Promise<AssistantResult> {
    const basket = (options.basket || []).filter(
      (i) => i && i.materialId && i.name && Number.isFinite(Number(i.qty)),
    );
    const [catalog, config] = await Promise.all([
      loadCatalog(options.cityCode || 'MYSURU'),
      this.integrations.getConfig(),
    ]);

    if (!config.geminiApiKey) {
      return await this.fallbackConcierge(message, catalog, basket, options.userId);
    }

    const catalogText = catalog
      .map(
        (m) =>
          `${m.slug} | ${m.name} | ${m.categoryGroup} | ₹${m.ratePerUnitInr}/${m.unit.toLowerCase()} | min ${m.minQty} ${m.unit.toLowerCase()}${m.disposalFeePerUnitInr ? ` | disposal fee ₹${m.disposalFeePerUnitInr}/${m.unit.toLowerCase()}` : ''}`,
      )
      .join('\n');
    const basketText =
      basket.length > 0
        ? basket
            .map(
              (i) =>
                `${i.materialId} | ${i.name}${i.slug ? ` | slug ${i.slug}` : ''} | qty ${i.qty} ${String(i.unit || 'KG').toLowerCase()}${i.condition ? ` | condition ${i.condition}` : ''}${i.note ? ` | note ${i.note}` : ''}`,
            )
            .join('\n')
        : 'Empty basket';

    const systemPrompt = `You are WRAPSCRAP AI Concierge, a friendly recycling assistant for the WRAPSCRAP doorstep pickup platform.
Talk with the customer and help them build and customize their pickup basket.
You can add items, change item quantity/condition/note, remove items, or clear the basket.

CATALOG (slug | name | category | city rate | minimum quantity | disposal fee):
${catalogText}

CURRENT BASKET (materialId | name | slug | qty | condition | note):
${basketText}

Return ONLY valid JSON with this exact shape:
{
  "reply": "short friendly message to the customer",
  "actions": [ ... ]
}
Action objects:
- { "type": "add", "slug": "<catalog slug>", "name": "<item name if customer used a specific name; otherwise use catalog name>", "qty": <number>, "condition": "<optional: Good | Fair | Needs inspection>", "note": "<optional>" }
- { "type": "update", "materialId": "<exact basket materialId to change>", "qty": <new total quantity>, "condition": "<optional>", "note": "<optional>" }
- { "type": "remove", "materialId": "<exact basket materialId>" }
- { "type": "clear" }

Rules:
- Use only slugs from the catalog. For a specific item such as "old laptop" or "Sunday newspaper", use the closest catalog slug and keep the customer's item name in "name".
- For update/remove, use the exact materialId shown in CURRENT BASKET. If the item is not in the basket, explain this in "reply" and do not add an action.
- Use quantity in the catalog unit. Ask a short follow-up question only when the material is unclear.
- If the customer asks a general question (rates, recycling guidance, pickup status), reply in "reply" with an empty "actions" array.
- Never invent prices. Use only the catalog rates. Keep "reply" concise, no markdown.
- Do not write anything outside the JSON object.`;

    const history = (options.history || [])
      .slice(-6)
      .filter((h) => String(h?.content ?? h?.text ?? '').trim())
      .map((h) => ({
        role: h.role === 'assistant' || h.role === 'model' ? 'model' : 'user',
        parts: [{ text: String(h.content ?? h.text ?? '').trim().slice(0, 2000) }],
      }));

    const payload = {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [
        ...history,
        { role: 'user', parts: [{ text: String(message || '').slice(0, 2000) }] },
      ],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 700,
        responseMimeType: 'application/json',
        // Disable thinking on 2.5 models to cut response time.
        thinkingConfig: { thinkingBudget: 0 },
      },
    };

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel || 'gemini-2.5-flash')}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(9_000),
        },
      );
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!res.ok || !text) {
        return await this.fallbackConcierge(message, catalog, basket, options.userId);
      }
      const cleaned = String(text).trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned) as { reply?: string; actions?: RawAction[] };
      const reply = String(parsed?.reply || '').trim() || 'How can I help with your pickup basket?';
      const actions = normalizeActions(Array.isArray(parsed?.actions) ? parsed.actions : [], catalog, basket);
      return { reply, actions };
    } catch (err) {
      console.error('Gemini concierge error:', err);
      return await this.fallbackConcierge(message, catalog, basket, options.userId);
    }
  }

  @Post('support/assistant')
  async assistant(
    @Body()
    body: {
      message?: string;
      cityCode?: string;
      history?: Array<{ role?: string; content?: string; text?: string }>;
      basket?: BasketSnapshotItem[];
    },
    @Req() req: any,
  ) {
    const message = String(body?.message || '').trim();
    if (!message) {
      return { reply: 'Please type a message.', actions: [] };
    }
    return this.concierge(message, {
      cityCode: body?.cityCode,
      history: Array.isArray(body?.history) ? body.history : [],
      basket: Array.isArray(body?.basket) ? body.basket : [],
      userId: req?.user?.sub,
    });
  }

  @Post('support/complaints')
  async createComplaint(
    @Body() body: { bookingRef?: string; subject: string; description: string },
    @Req() req: any,
  ) {
    const complaint = Complaint.create({
      userId: req.user.sub,
      bookingRef: body.bookingRef,
      subject: body.subject,
      description: body.description,
    });
    await complaint.save();
    return { complaint };
  }
}
@Module({
  imports: [IntegrationsModule],
  controllers: [NotificationsSupportController],
})export class NotificationsSupportModule {}
