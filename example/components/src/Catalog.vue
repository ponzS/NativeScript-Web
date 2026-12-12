<script setup lang="ts">
import { ref, computed, $navigateTo } from 'nativescript-vue'
import { groups } from './samples'
import { platform } from './platform'
import Detail from './Detail.vue'
const search = ref('')
const visible = computed(() =>
  groups
    .map((g) => ({
      ...g,
      entries: g.entries.filter((s) =>
        `${g.group} ${s.name} ${s.title} ${s.tags}`.toLowerCase().includes(search.value.trim().toLowerCase()),
      ),
    }))
    .filter((g) => g.entries.length),
)
</script>
<template>
  <Frame>
    <Page actionBarHidden="true" class="screen">
      <GridLayout rows="auto,auto,*" class="column">
        <GridLayout columns="*,auto" class="topline">
          <Label text="Native controls" class="display" />
          <Label col="1" :text="platform" class="platform" />
        </GridLayout>
        <SearchBar row="1" hint="Search by name or purpose" v-model="search" class="search" @loaded="$event.object.android?.clearFocus()" />
        <ScrollView row="2">
          <StackLayout class="catalog">
            <Label
              v-if="!visible.length"
              text="No matches. Try “Switch” or “toggle”."
              class="note"
              textWrap="true"
            />
            <StackLayout v-for="group in visible" :key="group.group">
              <Label :text="group.group" class="section" />
              <StackLayout class="surface">
                <GridLayout
                  v-for="(sample, i) in group.entries"
                  :key="sample.name"
                  :class="['item', { divider: i > 0 }]"
                  columns="*,auto,14"
                  :accessibilityLabel="sample.name + ' ' + sample.title"
                  @tap="$navigateTo(Detail, { props: { sample } })"
                >
                  <Label :text="sample.name" class="name" />
                  <Label col="1" :text="sample.title" class="caption" />
                  <Image col="2" width="14" height="14" verticalAlignment="middle" src="~/assets/chevron.png" />
                </GridLayout>
              </StackLayout>
            </StackLayout>
          </StackLayout>
        </ScrollView>
      </GridLayout>
    </Page>
  </Frame>
</template>
