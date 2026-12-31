import { embed } from "../js/utils.js";
import { score } from "../js/utils.js";
import { fetchEditors, fetchList } from "../js/content.js";
import { SUPABASE_URL, SUPABASE_KEY } from "../js/supabase-config.js";
import { readSession, getToken } from "../js/session.js";

import Spinner from "../js/spinner.js";
import LevelAuthors from "../js/levelauthors.js";

const DIFFICULTY_ORDER = ['easy', 'normal', 'hard', 'harder', 'insane', 'easy-demon', 'medium-demon', 'hard-demon', 'insane-demon', 'extreme-demon'];

const slug = (d) => d.trim().toLowerCase().replace(/\s+/g, '-');

function getRankColor(rank) {
    if (rank === 1) return '#fd0';
    if (rank === 2) return '#bbb';
    if (rank === 3) return '#c73';
    if (rank === 4) return '#5cc';
    if (rank === 5) return '#97e';
    if (rank > 200) return 'var(--color-legacy)';
    return null;
}

export default {
    components: { Spinner, LevelAuthors },
    props: {
        listName: String
    },
    template: `
        <main v-if="loading">
            <Spinner></Spinner>
        </main>

        <main v-else class="page-list" :class="{ 'device-phone': deviceChoice === 'phone' }">

            <div class="list-container">
            
                <div class="search-container">
                    <div class="search-row">
                        <input v-model="searchQuery" type="text" placeholder="Search levels..." class="search-input"/>
                    </div>
                    <div class="list-filters">
                        <label>Difficulty
                            <select v-model="difficultyFilter">
                                <option value="">All difficulties</option>
                                <option v-for="difficulty in difficultyOptions" :key="difficulty" :value="difficulty">{{ difficulty }}</option>
                            </select>
                        </label>
                        <label>Sort by
                            <select v-model="sortMode">
                                <option value="rank">Original rank</option>
                                <option value="enjoyment-desc">Enjoyment: highest first</option>
                                <option value="enjoyment-asc">Enjoyment: lowest first</option>
                            </select>
                        </label>
                        <div class="tag-filter">
                            <span class="filter-title">Tags</span>
                            <details>
                                <summary>{{ tagFilters.length ? tagFilters.length + ' selected' : 'All tags' }}</summary>
                                <div class="tag-options">
                                    <label v-for="tag in tagOptions" :key="tag">
                                        <input type="checkbox" :value="tag" v-model="tagFilters"> {{ tag }}
                                    </label>
                                </div>
                            </details>
                        </div>
                        <label v-if="isLinked">Completions
                            <select v-model="completionFilter">
                                <option value="">All levels</option>
                                <option value="completed">Completed</option>
                                <option value="uncompleted">Uncompleted</option>
                            </select>
                        </label>
                    </div>
                </div>

                <div class="list-scroll">

                    <table class="list" v-if="filteredList.length > 0">
                        <template v-for="(item, i) in filteredList" :key="i">

                            <tr v-if="item.originalIndex + 1 === 201" class="separator-row">
                                <td colspan="2">
                                    <div class="separator-text">LEGACY</div>
                                </td>
                            </tr>

                            <tr>
                                <td class="rank">
                                    <p class="type-label-lg"
                                       :style="{
                                           color: getRankColor(item.originalIndex + 1) || 'inherit',
                                       }">
                                        #{{ item.originalIndex + 1 }}
                                    </p>
                                </td>

                                <td class="level"
                                    :class="{ 'active': selected === item.originalIndex, 'error': !item.data, 'completed': isCompleted(item.data) }"
                                    :style="{'--outline-color': getRankColor(item.originalIndex + 1) || 'var(--color-on-background)'}">

                                    <button 
                                        @click="selected = item.originalIndex"
                                        :style="{ color: getRankColor(item.originalIndex + 1) || 'inherit' }"
                                    >
                                        <img v-if="item.data?.difficulty"
                                            :src="difficultyFace(item.data.difficulty)"
                                            :alt="item.data.difficulty"
                                            :title="item.data.difficulty"
                                            class="difficulty-face"
                                            loading="lazy">
                                        <span class="type-label-lg">
                                            {{ item.data?.name || \`Error (\${item.error}.json)\` }}
                                        </span>
                                    </button>
                                </td>
                            </tr>

                        </template>
                    </table>

                    <p v-else style="text-align:center; padding:1rem; opacity:0.7;">
                        No levels found.
                    </p>
                </div>
            </div>

            <div class="level-container">
                <div class="level" v-if="level">
                    <h1>{{ level.name }}</h1>

                    <LevelAuthors 
                        :creators="level.creators" 
                        :verifier="level.verifier"
                        :worldrecord="level.worldrecord">
                    </LevelAuthors>

                    <div style="display:flex;">
                        <div v-for="tag in level.tags" class="tag">{{ tag }}</div>
                    </div>

                    <div v-if="level.showcase" class="tabs">
                        <button 
                            class="tab" 
                            :class="{selected: !toggledShowcase}" 
                            @click="toggledShowcase = false"
                        >
                            <span class="type-label-lg">Verification</span>
                        </button>

                        <button 
                            class="tab" 
                            :class="{selected: toggledShowcase}" 
                            @click="toggledShowcase = true"
                        >
                            <span class="type-label-lg">Showcase</span>
                        </button>
                    </div>


                    <iframe
                        v-if="video"
                        class="video"
                        id="videoframe"
                        :src="video"
                        frameborder="0">
                    </iframe>

                    <div class="no-video" v-if="!video && !toggledShowcase">
                        <p style="opacity:0.6; margin:1rem 0 1rem;">
                            No verification video available for this level.
                        </p>
                    </div>

                    <ul class="stats">
                        <li>
                            <div class="type-title-sm">Points when completed</div>
                            <p>{{ score(selected + 1) }}</p>
                        </li>
                        <li>
                            <div class="type-title-sm">Enjoyment</div>
                            <p>{{ enjoyment ? enjoyment.average + ' / 100' : 'N/A' }}</p>
                            <small v-if="enjoyment">{{ enjoyment.count }} {{ enjoyment.count === 1 ? 'rating' : 'ratings' }}</small>
                        </li>
                        <li>
                            <div class="type-title-sm">ID</div>
                            <p>{{ level.id }}</p>
                        </li>
                        <li v-if="level.difficulty">
                            <div class="type-title-sm">Difficulty</div>
                            <p>{{ level.difficulty }}</p>
                        </li>
                        <li v-if="level.main_servers_id">
                            <div class="type-title-sm">Main Servers ID</div>
                            <p>{{ level.main_servers_id }}</p>
                        </li>
                        <li v-if="level.fps">
                            <div class="type-title-sm">FPS</div>
                            <p>{{ level.fps }}</p>
                        </li>
                        <li v-if="level.method">
                            <div class="type-title-sm">Method</div>
                            <p>{{ level.method }}</p>
                        </li>
                        <li v-if="level.initial_placement">
                            <div class="type-title-sm">Initial Placement</div>
                            <p>{{ level.initial_placement }}</p>
                        </li>
                    </ul>

                    <h2>Victors ({{ level.records?.length || 0 }})</h2>

                    <table class="records">
                        <tr v-for="record in level.records" class="record">
                            <td class="user">
                                <a v-if="hasRecordVideo(record.link)" :href="record.link" target="_blank"
                                   rel="noopener noreferrer" class="type-label-lg has-video">
                                    • <img v-if="countries[record.user.toLowerCase()]"
                                        :src="'https://flagcdn.com/24x18/' + countries[record.user.toLowerCase()].toLowerCase() + '.png'"
                                        :alt="countries[record.user.toLowerCase()]"
                                        :title="countries[record.user.toLowerCase()]"
                                        style="display:inline-block; vertical-align:middle; margin:0 6px"
                                        loading="lazy">
                                    {{ record.user }}
                                </a>
                                <span v-else class="type-label-lg no-record-video" title="No video available">
                                    • <img v-if="countries[record.user.toLowerCase()]"
                                        :src="'https://flagcdn.com/24x18/' + countries[record.user.toLowerCase()].toLowerCase() + '.png'"
                                        :alt="countries[record.user.toLowerCase()]"
                                        :title="countries[record.user.toLowerCase()]"
                                        style="display:inline-block; vertical-align:middle; margin:0 6px">
                                    {{ record.user }} <small class="video-unavailable">(no video)</small>
                                </span>
                            </td>
                        </tr>
                    </table>
                </div>

                <div v-else class="level"
                     style="height:100%; display:flex; justify-content:center; align-items:center;">
                    <p>(ノಠ益ಠ)ノ彡┻━┻</p>
                </div>
            </div>
        </main>
    `,

    data: () => ({
        list: [],
        filteredList: [],
        editors: [],
        loading: true,
        selected: 0,
        searchQuery: "",
        errors: [],
        toggledShowcase: false,
        countries: {},
        showFilters: false,
        difficultyFilter: "",
        sortMode: "rank",
        tagFilters: [],
        completedLevelPaths: [],
        verifiedLevelPaths: [],
        completionFilter: "",
        isLinked: false,
        deviceChoice: localStorage.getItem("minty-device"),
    }),

    computed: {
        enjoyment() {
            if (!this.level) return null;
            const ratings = [this.level.verifier_enjoyment, ...this.level.records.map(r => r.enjoyment)]
                .filter(value => value !== null && value !== undefined && value !== '')
                .map(Number);
            if (!ratings.length) return null;
            const total = ratings.reduce((sum, value) => sum + value, 0);
            return { average: Math.round(total / ratings.length * 10) / 10, count: ratings.length };
        },

        level() {
            return this.list[this.selected]?.[0];
        },

        allTags() {
            return [...new Set(
                this.list.flatMap(([level]) => level?.tags || [])
            )].filter(Boolean).sort((a, b) => a.localeCompare(b));
        },

        difficultyOptions() {
            return [...new Set(
                this.list
                    .map(([level]) => level?.difficulty)
                    .filter(Boolean)
            )].sort((a, b) => DIFFICULTY_ORDER.indexOf(slug(a)) - DIFFICULTY_ORDER.indexOf(slug(b)));
        },

        tagOptions() {
            return this.allTags;
        },

        video() {
            if (!this.level) return null;

            if (this.toggledShowcase) {
                if (
                    this.level.showcase &&
                    this.level.showcase.trim() !== "" &&
                    this.level.showcase.trim() !== "#"
                ) {
                    return embed(this.level.showcase);
                }
                return null;
            }

            if (
                this.level.verification &&
                this.level.verification.trim() !== "" &&
                this.level.verification.trim() !== "#"
            ) {
                return embed(this.level.verification);
            }

            return null;
        }
    },

    watch: {
        searchQuery() { this.applyFilter(); },
        difficultyFilter() { this.applyFilter(); },
        tagFilters() { this.applyFilter(); },
        completionFilter() { this.applyFilter(); },
        sortMode() { this.applyFilter(); }
    },

    async mounted() {
        this.list = await fetchList(this.listName);
        this.editors = await fetchEditors();

        if (!this.list) {
            this.errors = ["Failed to load list."];
            this.loading = false;
            return;
        }

        this.filteredList = this.list.map((entry, index) => ({
            data: entry[0],
            error: entry[1],
            originalIndex: index
        }));

        this.loading = false;
        this.loadCountries();
        this.loadCompletedLevels();
    },

    methods: {
        embed,
        score,
        getRankColor,

        difficultyFace(difficulty) {
            return `assets/difficulties/${slug(difficulty)}.png`;
        },

        getEnjoymentAverage(level) {
            if (!level) return null;

            const ratings = [
                level.verifier_enjoyment,
                ...(level.records || []).map(record => record.enjoyment)
            ]

            .filter(value => value !== null && value !== undefined && value !== '')
            .map(Number)
            .filter(Number.isFinite);

            if (!ratings.length) return null;

        return ratings.reduce((sum, value) => sum + value, 0) / ratings.length;
        },

        async loadCompletedLevels() {
            try {
                const session = readSession("userSession");
                if (!session?.userId) return;
                const token = await getToken("userSession");
                if (!token) return;
                const response = await fetch(
                    `${SUPABASE_URL}/rest/v1/players?user_id=eq.${encodeURIComponent(session.userId)}&select=name`,
                    { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` } }
                );
                if (!response.ok) return;
                const [player] = await response.json();
                if (!player?.name) return;
                const name = player.name.toLowerCase();
                this.isLinked = true;
                this.completedLevelPaths = this.list
                    .filter(([level]) => level?.records?.some(record => record.user?.toLowerCase() === name))
                    .map(([level]) => level.path);

                this.verifiedLevelPaths = this.list
                    .filter(([level]) => level?.verifier?.toLowerCase() === name)
                    .map(([level]) => level.path);
            } catch (error) {
                console.warn("Could not load completed levels for this account.", error);
            }
        },

        isCompleted(level) {
            return !!level?.path && (
                this.completedLevelPaths.includes(level.path) ||
                this.verifiedLevelPaths.includes(level.path)
            );
        },

        hasRecordVideo(link) {
            return typeof link === "string" && /^https?:\/\//i.test(link.trim()) && link.trim() !== "#";
        },

        async loadCountries() {
            try {
                const res = await fetch(`${SUPABASE_URL}/rest/v1/players?select=name,country&country=neq.`, {
                    headers: { apikey: SUPABASE_KEY },
                });
                if (res.ok) {
                    this.countries = Object.fromEntries((await res.json()).map(p => [p.name.toLowerCase(), p.country]));
                }
            } catch {
                console.warn("Could not load countries.");
            }
        },

        applyFilter() {
            const q = this.searchQuery.trim().toLowerCase();
            const isNumberSearch = /^\d+$/.test(q);
            const isHashNumberSearch = /^#\d+$/.test(q);
            const isTagSearch = /^#.+/.test(q);
            const desiredExactIndex = isHashNumberSearch ? parseInt(q.slice(1), 10) - 1 : null;

            this.filteredList = this.list
                .map((entry, index) => ({ data: entry[0], error: entry[1], originalIndex: index }))
                .filter(item => {
                    const level = item.data;
                    if (!level) return !q && !this.difficultyFilter && !this.tagFilters.length;
                    if (desiredExactIndex !== null && item.originalIndex !== desiredExactIndex) return false;

                    if (q && desiredExactIndex === null) {
                        if (isTagSearch) {
                            const tagQuery = q.slice(1).trim();
                            if (!level.tags?.some(tag => tag.toLowerCase().includes(tagQuery))) return false;
                        } else {
                            const matchesNumber = isNumberSearch && (item.originalIndex + 1).toString().includes(q);
                            const matchesName = level.name.toLowerCase().includes(q);
                            if (!matchesNumber && !matchesName) return false;
                        }
                    }
                    if (
                        this.difficultyFilter &&
                        level.difficulty?.toLowerCase() !==
                        this.difficultyFilter.toLowerCase()
                    ) return false;

                    if (!this.tagFilters.every(wanted =>
                        level.tags?.some(tag => tag.toLowerCase() === wanted.toLowerCase())
                    )) return false;
                    if (this.completionFilter &&
                        this.isCompleted(level) !== (this.completionFilter === "completed")) return false;
                    return true;
                });

            if (this.sortMode !== "rank") {
                this.filteredList.sort((a, b) => {
                    const enjoymentA = this.getEnjoymentAverage(a.data);
                    const enjoymentB = this.getEnjoymentAverage(b.data);

                    // Levels without ratings go last
                    if (enjoymentA === null && enjoymentB === null)
                        return a.originalIndex - b.originalIndex;

                    if (enjoymentA === null) return 1;
                    if (enjoymentB === null) return -1;

                    const difference = this.sortMode === "enjoyment-desc"
                        ? enjoymentB - enjoymentA
                        : enjoymentA - enjoymentB;

                    return difference || a.originalIndex - b.originalIndex;
                });
            }
        }
    }
};
