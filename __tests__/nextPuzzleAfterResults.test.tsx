import { configureStore, type UnknownAction } from "@reduxjs/toolkit"
import { act } from "react"
import { Provider } from "react-redux"
import GameBoard from "../components/game-board"
import gameReducer, { tickTimer } from "../lib/slices/gameSlice"
import { saveRound } from "../lib/utils/roundStorage"
import { click, findButton, mount, unmountAll } from "./mount"

// The board draws on a canvas, which jsdom doesn't have.
vi.mock("../components/island-map", () => ({ default: () => null }))

type GameState = ReturnType<typeof gameReducer>

const DAY_ID = "2026-12-23"
const HOUR_ID = "2026-12-23-12"
const LAST_SECOND = "test/lastSecond"

async function openPage() {
  const store = configureStore({
    reducer: {
      game: (state: GameState | undefined, action: UnknownAction): GameState =>
        action.type === LAST_SECOND
          ? { ...state!, score: 80, foundWords: ["shes"], timeLeft: 1, roundEndsAt: Date.now() }
          : gameReducer(state, action),
    },
  })
  await mount(
    <Provider store={store}>
      <GameBoard />
    </Provider>,
  )
  return store
}

async function playRound(store: Awaited<ReturnType<typeof openPage>>) {
  await act(async () => document.querySelector<HTMLButtonElement>("[aria-label='Start Game']")!.click())
  await act(async () => {
    store.dispatch({ type: LAST_SECOND })
    store.dispatch(tickTimer())
  })
}

async function pressWhenShown(label: string) {
  await vi.waitFor(() => expect(findButton(label)).toBeDefined(), { timeout: 4_000 })
  await click(label)
}

beforeEach(() => {
  window.localStorage.clear()
  window.sessionStorage.clear()
  // Only the date is fake, so the page's own timers still run.
  vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2026, 11, 23, 12, 30) })
})

afterEach(() => {
  unmountAll()
  vi.useRealTimers()
})

it("WORDISLES-T48 an hourly round leads to the Daily that is still open", async () => {
  const store = await openPage()
  await playRound(store)
  await pressWhenShown("Skip")
  await pressWhenShown("Play Today's Daily Puzzle")

  expect(store.getState().game).toMatchObject({
    puzzleMode: "daily",
    gameTimestamp: DAY_ID,
    gameActive: false,
    gameOver: false,
  })
})

it("WORDISLES-T48 a daily round leads to the hourly puzzle that is still open", async () => {
  const store = await openPage()
  await click("Daily")
  await playRound(store)
  await pressWhenShown("Play This Hour's Puzzle")

  expect(store.getState().game).toMatchObject({
    puzzleMode: "hourly",
    gameTimestamp: HOUR_ID,
    gameActive: false,
    gameOver: false,
  })
})

it("WORDISLES-T48 with both puzzles played the results offer a random one", async () => {
  saveRound({
    puzzleId: DAY_ID,
    mode: "daily",
    endsAt: Date.now() - 60_000,
    finished: true,
    score: 80,
    foundWords: ["shes"],
    completedObjectives: [],
    bonusWords: [],
    comboCount: 0,
    lastWordTime: 0,
  })
  const store = await openPage()
  await playRound(store)
  await pressWhenShown("Skip")
  await pressWhenShown("Play a Random Puzzle")

  expect(store.getState().game).toMatchObject({ puzzleMode: "random", gameActive: false, gameOver: false })
})
