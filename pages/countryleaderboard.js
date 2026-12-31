import { fetchLeaderboard } from '../js/content.js';
import { localize, round } from '../js/utils.js';
import { SUPABASE_URL, SUPABASE_KEY } from '../js/supabase-config.js';
import Spinner from '../js/spinner.js';

// Same users the player leaderboard hides
const HIDDEN = ['None', 'ribbonera', 'Artimae', 'KanyeWestOfficial', 'Dino', 'Vertix', 'Verim',
    'ForbidBasket', 'Cash', 'Cashy', 'vukalex', 'vukalex007'];
const COLORS = ['#fd0', '#bbb', '#c73', '#5cc', '#97e'];
const regions = new Intl.DisplayNames(['en'], { type: 'region' });

export default {
    components: { Spinner },
    props: { listName: String },
    template: `
        <main v-if="loading">
            <Spinner></Spinner>
        </main>
        <main v-else class="page-leaderboard-container"
            :class="{ 'device-phone': deviceChoice === 'phone' }">
            <div class="page-leaderboard">
                <div class="error-container">
                    <p class="error" v-if="error">{{ error }}</p>
                </div>

                <div class="board-container">
                    <table class="board">
                        <tr v-for="(c, i) in board" :key="c.code">
                            <td class="rank"><p class="type-label-lg" :style="{ color: color(i) }">#{{ i + 1 }}</p></td>
                            <td class="total"><p class="type-label-lg" :style="{ color: color(i) }">{{ localize(c.total) }}</p></td>
                            <td class="user" :class="{ active: selected === i }" :style="{ '--outline-color': color(i) || 'var(--color-on-background)' }">
                                <button @click="selected = i">
                                    <span class="type-label-lg" :style="{ color: color(i) }">
                                        <img :src="flag(c.code)" :alt="c.code" style="display:inline-block; vertical-align:middle; margin-right:8px">
                                        {{ c.name }}
                                    </span>
                                </button>
                            </td>
                        </tr>
                    </table>
                </div>

                <div class="player-container">
                    <div class="player" v-if="entry">
                        <h1>#{{ selected + 1 }} {{ entry.name }}</h1>
                        <h3>{{ localize(entry.total) }} points</h3>
                        <h2>Players ({{ entry.players.length }})</h2>
                        <table class="table">
                            <tr v-for="(p, i) in entry.players" :key="p.user">
                                <td class="rank"><p>#{{ i + 1 }}</p></td>
                                <td class="level"><p>{{ p.user }}</p></td>
                                <td class="score"><p>{{ localize(p.total) }}</p></td>
                            </tr>
                        </table>
                    </div>
                    <p v-else>No players with a country yet.</p>
                </div>
            </div>
        </main>
    `,
    data: () => ({
        loading: true,
        board: [],
        selected: 0,
        error: '',
        deviceChoice: localStorage.getItem("minty-device"),
    }),
    computed: {
        entry() { return this.board[this.selected]; },
    },
    async mounted() {
        try {
            const [players] = await fetchLeaderboard(this.listName);
            const res = await fetch(`${SUPABASE_URL}/rest/v1/players?select=name,country&country=neq.`, {
                headers: { apikey: SUPABASE_KEY },
            });
            if (!res.ok) throw new Error(await res.text());
            const countryOf = new Map((await res.json()).map((p) => [p.name.toLowerCase(), p.country]));

            const totals = {};
            for (const player of players) {
                const code = countryOf.get(player.user.toLowerCase());
                if (!code || HIDDEN.includes(player.user)) continue;
                totals[code] ??= { code, name: regions.of(code), total: 0, players: [] };
                totals[code].total += player.total;
                totals[code].players.push(player);
            }
            this.board = Object.values(totals)
                .map((c) => ({ ...c, total: round(c.total) }))
                .sort((a, b) => b.total - a.total);
        } catch (err) {
            console.error(err);
            this.error = 'Could not load the country leaderboard.';
        }
        this.loading = false;
    },
    methods: {
        localize,
        color(i) { return COLORS[i] ?? null; },
        flag(code) { return `https://flagcdn.com/24x18/${code.toLowerCase()}.png`; },
    },
};
