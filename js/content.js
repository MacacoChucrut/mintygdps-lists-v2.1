import { round, score } from "./utils.js";
import { SUPABASE_URL, SUPABASE_KEY } from "./supabase-config.js";

const cachedLists = {};
const cachedPacks = {};

export async function fetchList(listName) {
    if (cachedLists[listName]) {
        return cachedLists[listName];
    }

    const query = new URLSearchParams({
        list: `eq.${listName}`,

        select: 'position,initial_placement,level:levels(*,records(user:username,link,enjoyment))',

        order: 'position.asc,level_id.asc',
        'level.records.order': 'id.asc',
    });

    try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/placements?${query}`, {
            headers: { apikey: SUPABASE_KEY },
        });
        if (!response.ok) {
            throw new Error(await response.text());
        }

        const rows = await response.json();

        cachedLists[listName] = rows.map(({ initial_placement, level: { gd_id, world_record, records, ...level } }) => [
            { ...level,
                initial_placement,
                id: gd_id,
                worldrecord: world_record,
                records },
            null,
        ]);

        return cachedLists[listName];
    } catch (err) {
        console.error('Failed to load list.', err);
        return null;
    }
}

export async function fetchEditors() {
    try {
        const response = await fetch('/_editors.json');
        if (!response.ok) {
            throw new Error('could not load editors list.');
        }
        return await response.json();
    } catch (err) {
        console.error(err);
        return [];
    }
}

export async function fetchLeaderboard(listName, listFile = '_list.json') {
    const list = await fetchList(listName, listFile);

    let packs = [];
    try {
        packs = await fetchPacks(listName);
    } catch {
        console.warn('Error loading packs with rewards');
    }

    const scoreMap = {};
    const errs = [];

    list.forEach(([level, err], rank) => {
        if (err) {
            errs.push(err);
            return;
        }

        // Verification -------------------------------------------------------------------------------------
        const verifier =
            Object.keys(scoreMap).find(
                (u) => u.toLowerCase() === level.verifier.toLowerCase(),
            ) || level.verifier;
        scoreMap[verifier] ??= {
            verified: [],
            completed: [],
        };
        const { verified } = scoreMap[verifier];
        verified.push({
            rank: rank + 1,
            level: level.name,
            path: level.path,
            score: score(rank + 1),
            link: level.verification,
        });

        // Records --------------------------------------------------------------------------------------------
        level.records.forEach((record) => {
            const user =
                Object.keys(scoreMap).find(
                    (u) => u.toLowerCase() === record.user.toLowerCase(),
                ) || record.user;
            scoreMap[user] ??= {
                verified: [],
                completed: [],
            };
            const { completed } = scoreMap[user];
            completed.push({
                rank: rank + 1,
                level: level.name,
                path: level.path,
                score: score(rank + 1),
                link: record.link,
            });
        });
    });

    const res = Object.entries(scoreMap).map(([user, scores]) => {
        const { verified, completed } = scores;
        let total = [verified, completed]
            .flat()
            .reduce((prev, cur) => prev + cur.score, 0);

        const completedLevels = completed.map(l => l.path);
        const verifiedLevels = verified.map(l => l.path);
        const allCompletedLevels = [...new Set([...completedLevels, ...verifiedLevels])];

        const packsCompleted = [];
        for (const pack of packs) {
            if (pack.levels.every((lvl) => allCompletedLevels.includes(lvl))) {
                packsCompleted.push({
                    name: pack.name,
                    color: pack.color || 'var(--color-primary)',
                });
                if (pack.reward) total += pack.reward;
            }
        }

        return {
            user,
            total: round(total),
            packsCompleted,
            ...scores,
        };
    });

    return [res.sort((a, b) => b.total - a.total), errs];
}

export async function fetchPacks(listName) {

    
    if (cachedPacks[listName]) {
        return cachedPacks[listName];
    }

    try {
        const query = new URLSearchParams({
            list: `eq.${listName}`,
            select: 'name,levels',
            order: 'name.asc',
        });
        const response = await fetch(`${SUPABASE_URL}/rest/v1/packs?${query}`, {
            headers: { apikey: SUPABASE_KEY },
        });
        if (!response.ok) {
            throw new Error("failed to load pack list.");
        }
        const rows = await response.json();

        const list = await fetchList(listName);

        const levelMap = new Map(
            list
            .filter(([lvl]) => lvl)
            .map(([lvl], index) => [
                lvl.path,
                {
                    level: lvl,
                    rank: index + 1,
                }
            ])
        );

        const validPacks = rows
            .map(p => ({ ...p, levels: p.levels.filter(path => levelMap.has(path)) }))
            .filter(p => p.levels.length > 0);

        validPacks.forEach(pack => {
            let totalReward = 0;
            const ranks = [];
            let invalid = false;

            pack.levels.forEach(levelPath => {

                const entry = levelMap.get(levelPath);

                if (!entry) {
                    console.warn(`level not found: ${levelPath}`);
                    return;
                }

                const rank = entry.rank;

                ranks.push(rank);

                if (rank > 200) invalid = true;

                totalReward += score(rank);
            });

            const avgRank =
                ranks.length > 0
                    ? ranks.reduce((a, b) => a + b, 0) / ranks.length
                    : 999;

            let multiplier = 1;

            if (avgRank <= 25) multiplier = 0.7;
            else if (avgRank <= 50) multiplier = 0.65;
            else if (avgRank <= 100) multiplier = 0.6;
            else if (avgRank <= 150) multiplier = 0.55;
            else multiplier = 0.5;

            if (invalid) {
                pack.reward = 0;
                pack.warning =
                    "This pack does not grant points because it contains Legacy levels.";
            } else {
                pack.reward = round(totalReward * multiplier);
            }
        });

        cachedPacks[listName] = validPacks;
        return cachedPacks[listName];

    } catch (err) {
        console.error("error fetching packs:", err);
        return [];
    }
}