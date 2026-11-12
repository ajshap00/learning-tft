/**
 * The augment picture's logic: the choose-one-of-three moment with one card
 * per kind of augment the lesson names (economy, combat and item, trait), a reroll
 * under each card that swaps it for another example of its kind, a few
 * made-up situations, and how well each card fits each situation. No real
 * augment names. Nothing here reads a live game.
 */

export type AugmentKind = "economy" | "combat" | "plan";

export type AugmentCard = { kind: AugmentKind; title: string; text: string; /** Fits the board you already have (plan cards only). */ offPlan?: boolean };

/** Examples per kind; a reroll moves to the next one. Words follow the lesson text. */
export const CARDS: Record<AugmentKind, AugmentCard[]> = {
  economy: [
    { kind: "economy", title: "Economy", text: "More gold in later rounds." },
    { kind: "economy", title: "Economy", text: "Free units later in the game." },
  ],
  combat: [
    { kind: "combat", title: "Combat", text: "Your units deal more damage, starting now." },
    { kind: "combat", title: "Combat", text: "Your units are tougher, starting now." },
  ],
  plan: [
    { kind: "plan", title: "Trait", text: "Boosts a trait your board already has." },
    { kind: "plan", title: "Trait", text: "Boosts a trait you do not play.", offPlan: true },
  ],
};

export const KINDS: AugmentKind[] = ["economy", "combat", "plan"];

export type SituationId = "low" | "ahead" | "trait";

export const SITUATIONS: { id: SituationId; label: string; text: string }[] = [
  { id: "low", label: "Low and losing", text: "You are low on health and losing fights." },
  { id: "ahead", label: "Healthy and ahead", text: "You are healthy and winning early." },
  { id: "trait", label: "Strong trait", text: "Your board already has a strong trait, and your health is fine." },
];

export type Fit = "best" | "okay" | "poor";

export function cardFor(kind: AugmentKind, rerolls: number): AugmentCard {
  const list = CARDS[kind];
  return list[rerolls % list.length];
}

/** How well a card fits a situation, with one plain sentence on why. */
export function fitOf(situation: SituationId, card: AugmentCard): { fit: Fit; text: string } {
  if (card.offPlan)
    return { fit: "poor", text: "A boost for a trait you do not play sounds strong but helps little. Pick one that fits your board, or reroll." };
  if (situation === "low") {
    if (card.kind === "combat") return { fit: "best", text: "Best fit: low on health, you need to win fights soon, and combat helps right away." };
    if (card.kind === "economy") return { fit: "poor", text: "Risky: gold later helps only if you live that long. Combat helps most when you are losing." };
    return { fit: "okay", text: "It boosts the board you have, which helps a little now. Combat helps more when you are losing." };
  }
  if (situation === "ahead") {
    if (card.kind === "economy") return { fit: "best", text: "Good fit: healthy and ahead, you can afford to invest, and economy pays off later." };
    if (card.kind === "combat") return { fit: "okay", text: "Fine, but you are already winning. Healthy and ahead is a good time for economy." };
    return { fit: "okay", text: "Fine if you keep that trait. Healthy and ahead, economy can pay off even more." };
  }
  if (card.kind === "plan") return { fit: "best", text: "Best fit: it boosts the trait your board already has, so it helps every fight." };
  if (card.kind === "combat") return { fit: "okay", text: "Fine: stronger fights always help. A boost for your trait fits even better." };
  return { fit: "okay", text: "Fine while your health is good. Remember: taking only economy augments is risky." };
}

/** Stage-round names such as "2-1" from the rules text ("2-1, 3-2 and 4-2"). */
export function augmentRoundList(text: string): string[] {
  return text.match(/\d+-\d+/g) ?? [];
}
