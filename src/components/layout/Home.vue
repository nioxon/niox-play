<script setup>
import HeroBanner from '@/components/home/HeroBanner.vue'
import ContentRow from '@/components/home/ContentRow.vue'
import { useMovies } from '@/store/useMovies'

const { trendingShows, popularMovies, sportsHighlights } = useMovies()
</script>

<template>
  <HeroBanner />
  
  <!-- Content Rows Section -->
  <div class="px-4 md:px-8 pb-12 space-y-8 md:space-y-12 -mt-6 md:-mt-10 lg:-mt-12 relative z-20">
    <ContentRow title="Top 10 in India Today" :items="trendingShows" :is-top10="true" />
    <ContentRow title="Shows For You" :items="popularMovies" />
    <ContentRow title="Popular Movies" :items="trendingShows" />
    <ContentRow title="Sports Highlights" :items="sportsHighlights" />
  </div>
</template>