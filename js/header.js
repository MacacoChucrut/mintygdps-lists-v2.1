/* important notice: j */

export default {
    data() {
        return {
            menuOpen: false
        };
    },

    computed: {
        currentList() {
            return this.$route.params.listName || "demonlist";
        },

        headerTitle() {
            const route = this.$route;

            if (route.path === "/") return "HOME";
            if (route.path === "/admin") return "ADMIN";
            if (route.path === "/account") return "ACCOUNT";

            switch (route.params.listName) {
                case "demonlist": return "DEMONLIST";
                case "pemonlist": return "PEMONLIST";
                case "challengelist": return "CHALLENGE LIST";
                case "unratedlist": return "UNRATED LIST";
                case "impossiblelist": return "IMPOSSIBLE LIST";
                default: return "BRO WHAT ARE YOU DOING";
            }
        }
    },

    watch: {
        $route() {
            this.menuOpen = false;
        }
    },

    template: `
        <header>
            <router-link to="/" class="header-brand">
                <img src="assets/icon.png">
                <h1>{{ headerTitle }}</h1>
            </router-link>

            <button
                class="mobile-menu-toggle"
                @click="menuOpen = !menuOpen"
                :aria-expanded="menuOpen"
                aria-label="Toggle navigation"
            >
                {{ menuOpen ? "✕" : "☰" }}
            </button>

            <nav class="header-buttons" :class="{ 'menu-open': menuOpen }">

                <div class="dropdown list-dropdown">
                    <button class="dropbtn">
                        {{ headerTitle === "HOME" || headerTitle === "ADMIN" || headerTitle === "ACCOUNT"
                            ? "LISTS"
                            : headerTitle }}
                        ▼
                    </button>

                    <div class="dropdown-content">
                        <router-link
                            v-for="list in [
                                { name: 'DEMONLIST', path: 'demonlist' },
                                { name: 'PEMONLIST', path: 'pemonlist' },
                                { name: 'CHALLENGE LIST', path: 'challengelist' },
                                { name: 'UNRATED LIST', path: 'unratedlist' },
                                { name: 'IMPOSSIBLE LIST', path: 'impossiblelist' }
                            ]"
                            :key="list.path"
                            :to="'/' + list.path"
                            :class="{ 'active-list': currentList === list.path }"
                        >
                            {{ list.name }}
                        </router-link>
                    </div>
                </div>

                <router-link :to="'/' + currentList + '/packs'">
                    PACKS
                </router-link>

                <div class="dropdown">
                    <button class="dropbtn">
                        LEADERBOARD ▼
                    </button>

                    <div class="dropdown-content">
                        <router-link :to="'/' + currentList + '/leaderboard'">
                            PLAYERS
                        </router-link>

                        <router-link :to="'/' + currentList + '/leaderboard/countries'">
                            COUNTRIES
                        </router-link>
                    </div>
                </div>

                <router-link :to="'/' + currentList + '/roulette'">
                    ROULETTE
                </router-link>

                <router-link to="/account">
                    ACCOUNT
                </router-link>
            </nav>
        </header>
    `
};