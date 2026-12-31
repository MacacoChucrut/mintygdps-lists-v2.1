```js
import { SUPABASE_URL as URL_, SUPABASE_KEY as KEY } from '../js/supabase-config.js';
import { COUNTRIES } from '../js/countries.js';
import { readSession, saveSession, getToken, endSession } from '../js/session.js';

const LISTS = ['demonlist', 'pemonlist', 'challengelist', 'unratedlist', 'impossiblelist'];

const DIFFICULTIES = [
    'Easy', 'Normal', 'Hard', 'Harder', 'Insane',
    'Easy Demon', 'Medium Demon', 'Hard Demon',
    'Insane Demon', 'Extreme Demon'
];

const FIELDS = {
    name: 'Name',
    gd_id: 'ID',
    creators: 'Creators (comma separated)',
    verifier: 'Verifier',
    verifier_enjoyment: 'Verifier enjoyment (0-100)',
    verification: 'Verification video (YouTube and Medal only)',
    showcase: 'Showcase (optional)',
    difficulty: 'Difficulty',
    main_servers_id: 'Main servers ID',
    initial_placement: 'Initial placement',
    fps: 'FPS (challenge/unrated list)',
    world_record: 'World record (impossible list)',
    tags: 'Tags (comma separated)'
};

const toRating = (t) =>
    String(t ?? '').trim() === '' ? null : Number(String(t).replace(',', '.'));

const split = (t) =>
    String(t).split(',').map((x) => x.trim()).filter(Boolean);

export default {
    template: `
    <main class="admin">
        <p v-if="msg"><strong>{{ msg }}</strong></p>

        <div v-if="!token">
            <label>Email<input v-model="email" type="email"></label>
            <label>Password<input v-model="password" type="password" @keyup.enter="login"></label>
            <button @click="login">Login</button>
        </div>

        <template v-else>
            <div>
                <select v-model="list" @change="load">
                    <option v-for="l in lists">{{ l }}</option>
                </select>

                <div class="admin-type-select">
                    <button @click="tab = 'levels'; form = null">Levels</button>
                    <button @click="tab = 'packs'; form = null">Packs</button>
                    <button @click="tab = 'players'; form = null">Players</button>
                    <button @click="logout">Log out</button>
                </div>
            </div>

            <hr>

            <div v-if="!form">
                <button v-if="tab !== 'players'" @click="tab === 'levels' ? editLevel() : editPack()">+ Add</button>

                <input v-model="search" placeholder="Search...">

                <div v-for="item in shown" :key="item.id">
                    <button @click="open(item)">
                        <template v-if="tab === 'levels'">
                            #{{ levels.indexOf(item) + 1 }} -
                        </template>
                        {{ item.name }}
                    </button>
                </div>
            </div>

            <div v-else-if="tab === 'levels'">
                <button @click="form = null">Go back</button>

                <label>
                    List
                    <select v-model="form.list">
                        <option v-for="l in lists">{{ l }}</option>
                    </select>
                </label>

                <label>
                    Position #
                    <input v-model.number="form.rank" type="number" min="1">
                </label>

                <label v-for="(text, key) in fields">
                    {{ text }}

                    <select v-if="key === 'difficulty'" v-model="form[key]">
                        <option v-for="d in difficulties" :value="d">
                            {{ d }}
                        </option>
                    </select>

                    <input v-else v-model="form[key]">
                </label>

                <button @click="saveLevel">Save</button>

                <template v-if="form.id">
                    <button @click="remove('levels')">Remove level</button>

                    <hr>

                    <h3>Records</h3>

                    <div v-for="r in form.records" :key="r.id">
                        <label>User<input v-model="r.username"></label>
                        <label>Link<input v-model="r.link"></label>
                        <label>Enjoyment (0-100)<input v-model="r.enjoyment"></label>

                        <button @click="saveRecord(r)">Save record</button>
                        <button @click="removeRecord(r)">Remove</button>

                        <hr>
                    </div>

                    <h3>New record</h3>

                    <label>User<input v-model="record.username"></label>
                    <label>Link<input v-model="record.link"></label>
                    <label>Enjoyment (0-100)<input v-model="record.enjoyment"></label>

                    <button @click="addRecord">Add record</button>
                </template>
            </div>

            <div v-else-if="tab === 'players'">
                <button @click="form = null">Go back</button>

                <label>
                    Name
                    <input v-model="form.name">
                </label>

                <label>
                    Country
                    <select v-model="form.country">
                        <option value="">None</option>
                        <option v-for="c in countries" :value="c.code">
                            {{ c.name }}
                        </option>
                    </select>
                </label>

                <button @click="savePlayer">Save</button>

                <p>
                    {{ form.user_id ? 'Linked to an account.' : 'No account linked.' }}
                </p>

                <label>
                    Account code
                    <input v-model="code">
                </label>

                <button @click="linkPlayer">Link account</button>

                <hr>

                <h3>Player activity</h3>

                <p v-if="loadingActivity">Loading player activity...</p>

                <template v-else>
                    <div class="player-stats">
                        <div>
                            <strong>{{ playerActivity.records.length }}</strong>
                            <span>Records</span>
                        </div>

                        <div>
                            <strong>{{ playerActivity.verified.length }}</strong>
                            <span>Verified</span>
                        </div>

                        <div>
                            <strong>{{ playerActivity.created.length }}</strong>
                            <span>Created</span>
                        </div>
                    </div>

                    <hr>

                    <h3>Records</h3>

                    <p v-if="!playerActivity.records.length">
                        No records found.
                    </p>

                    <div v-for="r in playerActivity.records" :key="r.id">
                        <strong>{{ r.level?.name || 'Unknown level' }}</strong>

                        <p>List: {{ r.level?.list || 'Unknown' }}</p>
                        <p>Enjoyment: {{ r.enjoyment ?? 'N/A' }}</p>

                        <a
                            v-if="r.link && r.link !== '#'"
                            :href="r.link"
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Record link
                        </a>

                        <hr>
                    </div>

                    <h3>Verified</h3>

                    <p v-if="!playerActivity.verified.length">
                        No verifications found.
                    </p>

                    <div v-for="l in playerActivity.verified" :key="l.id">
                        <strong>{{ l.name }}</strong>
                        <p>List: {{ l.list }}</p>
                        <p>Position: #{{ l.position }}</p>
                        <hr>
                    </div>

                    <h3>Created</h3>

                    <p v-if="!playerActivity.created.length">
                        No created levels found.
                    </p>

                    <div v-for="l in playerActivity.created" :key="l.id">
                        <strong>{{ l.name }}</strong>
                        <p>List: {{ l.list }}</p>
                        <p>Position: #{{ l.position }}</p>
                        <hr>
                    </div>
                </template>
            </div>

            <div v-else>
                <label>Name<input v-model="form.name"></label>

                <button @click="savePack">Save</button>
                <button @click="form = null">Go back</button>

                <button v-if="form.id" @click="remove('packs')">
                    Delete pack
                </button>

                <label v-for="l in levels" :key="l.path">
                    <input type="checkbox" :value="l.path" v-model="form.levels">
                    #{{ levels.indexOf(l) + 1 }} {{ l.name }}
                </label>
            </div>
        </template>
    </main>`,

    data: () => ({
        token: readSession('adminSession')?.access,
        email: '',
        password: '',
        msg: '',

        lists: LISTS,
        difficulties: DIFFICULTIES,
        fields: FIELDS,

        list: 'demonlist',
        tab: 'levels',
        search: '',

        levels: [],
        packs: [],
        players: [],

        code: '',
        countries: COUNTRIES,
        form: null,

        record: {
            username: '',
            link: '',
            enjoyment: ''
        },

        playerActivity: {
            records: [],
            verified: [],
            created: []
        },

        loadingActivity: false
    }),

    computed: {
        shown() {
            const items = this[this.tab];

            return items.filter((i) =>
                i.name.toLowerCase().includes(this.search.toLowerCase())
            );
        }
    },

    watch: {
        'form.rank'(rank, old) {
            if (
                this.form &&
                !this.form.id &&
                this.form.initial_placement === \`#\${old}\`
            ) {
                this.form.initial_placement = \`#\${rank}\`;
            }
        }
    },

    mounted() {
        if (this.token) this.load();
    },

    methods: {
        async api(path, method = 'GET', body) {
            if (this.token) {
                this.token = await getToken('adminSession');

                if (!this.token) {
                    this.logout();
                    this.msg = 'Your session expired. Log in again.';
                    throw new Error(this.msg);
                }
            }

            const res = await fetch(\`\${URL_}\${path}\`, {
                method,

                headers: {
                    apikey: KEY,
                    'Content-Type': 'application/json',
                    Prefer: 'return=representation',
                    ...(this.token && {
                        Authorization: \`Bearer \${this.token}\`
                    })
                },

                body: body && JSON.stringify(body)
            });

            const data = await res.json().catch(() => null);

            if (res.status === 401) this.logout();

            if (
                !res.ok ||
                (['PATCH', 'DELETE'].includes(method) && !data?.length)
            ) {
                this.msg = \`Error: \${data?.message || data?.msg || data?.error_description || 'access denied'}\`;
                throw new Error(this.msg);
            }

            return data;
        },

        async login() {
            this.msg = '';

            const data = await this.api(
                '/auth/v1/token?grant_type=password',
                'POST',
                {
                    email: this.email,
                    password: this.password
                }
            );

            this.token = data.access_token;
            this.password = '';

            saveSession('adminSession', data);

            if (!(await this.api('/rest/v1/rpc/is_admin', 'POST', {}))) {
                this.logout();
                this.msg = 'This user is not an admin.';
                return;
            }

            await this.load();
        },

        logout() {
            endSession('adminSession');
            this.token = null;
            this.form = null;
        },

        async load() {
            this.form = null;

            const q = \`list=eq.\${this.list}\`;

            this.levels = await this.api(
                \`/rest/v1/levels?\${q}&select=*,records(*)&records.order=id.asc&order=position.asc,id.asc\`
            );

            this.packs = await this.api(
                \`/rest/v1/packs?\${q}&order=name.asc\`
            );

            this.players = await this.api(
                '/rest/v1/players?select=*&order=name.asc'
            );
        },

        async open(item) {
            if (this.tab === 'levels') {
                this.editLevel(item);
            } else if (this.tab === 'packs') {
                this.editPack(item);
            } else {
                this.msg = '';
                this.code = '';

                this.playerActivity = {
                    records: [],
                    verified: [],
                    created: []
                };

                this.form = { ...item };

                await this.loadPlayerActivity(item.name);
            }
        },

        async loadPlayerActivity(username) {
            this.loadingActivity = true;

            try {
                const name = username.trim();

                const records = await this.api(
                    \`/rest/v1/records?username=ilike.\${encodeURIComponent(name)}&select=*&order=id.desc\`
                );

                const allLevels = [];

                for (const list of LISTS) {
                    const levels = await this.api(
                        \`/rest/v1/levels?list=eq.\${list}&select=id,name,path,list,verifier,creators,position&order=position.asc\`
                    );

                    allLevels.push(...levels);
                }

                this.playerActivity = {
                    records: records.map(record => ({
                        ...record,
                        level: allLevels.find(l => l.id === record.level_id)
                    })),

                    verified: allLevels.filter(level =>
                        level.verifier?.trim().toLowerCase() === name.toLowerCase()
                    ),

                    created: allLevels.filter(level =>
                        (Array.isArray(level.creators) ? level.creators : [])
                            .some(creator =>
                                creator.trim().toLowerCase() === name.toLowerCase()
                            )
                    )
                };

            } catch (error) {
                console.error('Could not load player activity:', error);
            } finally {
                this.loadingActivity = false;
            }
        },

        async savePlayer() {
            const { id, name, country } = this.form;

            await this.api(
                \`/rest/v1/players?id=eq.\${id}\`,
                'PATCH',
                {
                    name: name.trim(),
                    country
                }
            );

            await this.load();
            this.msg = 'Player saved.';
        },

        async linkPlayer() {
            await this.api(
                '/rest/v1/rpc/link_player',
                'POST',
                {
                    player: this.form.id,
                    account: this.code.trim()
                }
            );

            await this.load();
            this.msg = 'Account linked.';
        },

        editLevel(level) {
            this.msg = '';

            const form = level
                ? { ...level, rank: this.levels.indexOf(level) + 1 }
                : {
                    list: this.list,
                    rank: this.levels.length + 1,
                    records: []
                };

            for (const key in FIELDS) {
                form[key] = String(form[key] ?? '');
            }

            if (!level) form.initial_placement = \`#\${form.rank}\`;

            this.form = form;
        },

        editPack(pack) {
            this.msg = '';

            this.form = pack
                ? { ...pack, levels: [...pack.levels] }
                : { name: '', levels: [] };
        },

        async saveLevel() {
            const f = this.form;

            if (!f.name.trim() || !f.verifier.trim()) {
                this.msg = 'Name or Verifier missing.';
                return;
            }

            const body = { list: f.list };

            for (const key in FIELDS) {
                body[key] = f[key].trim();
            }

            body.gd_id = Number(f.gd_id) || null;
            body.main_servers_id = Number(f.main_servers_id) || null;
            body.creators = split(f.creators);
            body.tags = split(f.tags);
            body.verifier_enjoyment = toRating(f.verifier_enjoyment);

            const others = (
                await this.api(
                    \`/rest/v1/levels?list=eq.\${f.list}&select=id,position&order=position.asc,id.asc\`
                )
            ).filter((l) => l.id !== f.id);

            const i = Math.min(
                Math.max((f.rank || 1) - 1, 0),
                others.length
            );

            const prev = others[i - 1]?.position;
            const next = others[i]?.position;

            body.position =
                prev === undefined
                    ? (next ?? 2) - 1
                    : next === undefined
                        ? prev + 1
                        : (prev + next) / 2;

            if (!f.id && body.initial_placement === \`#\${f.rank}\`) {
                body.initial_placement = \`#\${i + 1}\`;
            }

            if (!f.id) {
                body.path =
                    f.name.toLowerCase()
                        .replace(/[^a-z0-9]+/g, '_')
                        .replace(/^_|_$/g, '') ||
                    \`level_\${Date.now()}\`;
            }

            await this.api(
                \`/rest/v1/levels\${f.id ? \`?id=eq.\${f.id}\` : ''}\`,
                f.id ? 'PATCH' : 'POST',
                body
            );

            this.list = f.list;

            await this.load();
            this.msg = 'Level saved';
        },

        async savePack() {
            const f = this.form;

            if (!f.name.trim()) {
                this.msg = 'Name missing';
                return;
            }

            await this.api(
                \`/rest/v1/packs\${f.id ? \`?id=eq.\${f.id}\` : ''}\`,
                f.id ? 'PATCH' : 'POST',
                {
                    list: this.list,
                    name: f.name.trim(),
                    levels: f.levels
                }
            );

            await this.load();
            this.msg = 'Pack saved.';
        },

        async remove(table) {
            if (!window.confirm(\`Delete "\${this.form.name}"?\`)) return;

            await this.api(
                \`/rest/v1/\${table}?id=eq.\${this.form.id}\`,
                'DELETE'
            );

            await this.load();
            this.msg = 'Deleted.';
        },

        async addRecord() {
            const username = this.record.username.trim();

            if (!username) return;

            const [row] = await this.api(
                '/rest/v1/records',
                'POST',
                {
                    level_id: this.form.id,
                    username,
                    link: this.record.link.trim() || '#',
                    enjoyment: toRating(this.record.enjoyment)
                }
            );

            this.form.records.push(row);

            this.levels.find(
                (l) => l.id === this.form.id
            ).records = this.form.records;

            this.record = {
                username: '',
                link: '',
                enjoyment: ''
            };
        },

        async saveRecord(r) {
            const username = String(r.username).trim();

            if (!username) {
                this.msg = 'User missing.';
                return;
            }

            const [row] = await this.api(
                \`/rest/v1/records?id=eq.\${r.id}\`,
                'PATCH',
                {
                    username,
                    link: String(r.link).trim() || '#',
                    enjoyment: toRating(r.enjoyment)
                }
            );

            Object.assign(r, row);

            this.msg = \`Record of \${r.username} saved.\`;
        },

        async removeRecord(r) {
            if (!window.confirm(\`Remove \${r.username}'s record?\`)) return;

            await this.api(
                \`/rest/v1/records?id=eq.\${r.id}\`,
                'DELETE'
            );

            this.form.records.splice(
                this.form.records.indexOf(r),
                1
            );
        }
    }
};
```
