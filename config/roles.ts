/**
 * How often the role estimate (scripts/lib/estimate-role.mjs) picks the right
 * job, as a share from 0 to 1, rounded DOWN to the nearest 10% so the picture
 * never overstates it. Measured on 2026-11-12 against CommunityDragon's
 * cdragon/tft/en_us.json: the rule was tuned on sets 15 and 16 and then run,
 * unchanged, over set 17's units that carry a real role. It got 53 of the 60
 * tanks, fighters, marksmen and casters right (88%). It never picks assassin
 * or specialist, so every such unit (12 across the three sets) is wrong;
 * counting those, it is right a little over 8 times in 10. The picture quotes
 * it as "about 8 in 10". Checked again on set 18 against MetaTFT's roles
 * (2026-11-12): 56 of 71 jobs right (79%). Set 18 now takes those roles, so
 * the estimate is only a fallback. Re-measure when the rule changes.
 */
export const ROLE_ESTIMATE_ACCURACY = 0.8;
