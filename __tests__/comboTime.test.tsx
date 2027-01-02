import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import CompactTopBar, { comboTimeShare } from "../components/compact-top-bar"
import gameReducer from "../lib/slices/gameSlice"
import { mount, unmountAll } from "./mount"

const NOW = Date.UTC(2026, 11, 23, 12)

afterEach(() => {
  unmountAll()
  vi.useRealTimers()
})

function bar() {
  const base = gameReducer(undefined, { type: "@@init" })
  const store = configureStore({
    reducer: { game: gameReducer },
    preloadedState: { game: { ...base, comboCount: 3, lastWordTime: NOW, gameActive: true } },
  })
  return (
    <Provider store={store}>
      <CompactTopBar
        score={0}
        timeLeft={90}
        comboCount={3}
        onOpenSettings={() => {}}
        gameActive
        theme="tropical"
        objectivesCompleted={0}
        totalObjectives={3}
        foundWordsCount={0}
        onShowObjectives={() => {}}
        onShowFoundWords={() => {}}
        onShowShareModal={() => {}}
      />
    </Provider>
  )
}

const badge = () => document.querySelector("[data-testid='combo']") as HTMLElement | null

describe("combo time", () => {
  it("WORDISLES-T50 comboTimeShare goes from one to zero", () => {
    expect(comboTimeShare(NOW, 15000, NOW)).toBe(1)
    expect(comboTimeShare(NOW, 15000, NOW + 7500)).toBe(0.5)
    expect(comboTimeShare(NOW, 15000, NOW + 15000)).toBe(0)
    expect(comboTimeShare(NOW, 15000, NOW + 20000)).toBe(0)
    expect(comboTimeShare(NOW, 15000, NOW - 1000)).toBe(1)
    expect(comboTimeShare(0, 15000, NOW)).toBe(0)
  })

  it("WORDISLES-T50 the combo badge goes out when the combo's time is over", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW })
    await mount(bar())
    await vi.waitFor(() => expect(badge()?.textContent).toBe("3×"))
    vi.setSystemTime(NOW + 15000)
    // The badge must not linger with an empty line: whenever it is present, its line has time left.
    await vi.waitFor(() => {
      const line = document.querySelector("[data-testid='combo-time']") as HTMLElement | null
      if (line) expect(parseFloat(line.style.width)).toBeGreaterThan(0)
      expect(badge()).toBeNull()
    })
  })

  it("WORDISLES-T50 the line in the combo badge shows the time that is left", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW })
    await mount(bar())
    await vi.waitFor(() => expect(badge()).not.toBeNull())
    vi.setSystemTime(NOW + 7500)
    // vi.waitFor moves the faked clock on each poll, so wait in real time instead.
    await new Promise((resolve) => setTimeout(resolve, 600))
    const width = parseFloat((document.querySelector("[data-testid='combo-time']") as HTMLElement).style.width)
    expect(width).toBeLessThanOrEqual(50)
    expect(width).toBeGreaterThan(40)
  })

  it("WORDISLES-T50 the combo badge is still there just before the time is over", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW })
    await mount(bar())
    await vi.waitFor(() => expect(badge()).not.toBeNull())
    vi.setSystemTime(NOW + 14000)
    await new Promise((resolve) => setTimeout(resolve, 600))
    expect(badge()?.textContent).toBe("3×")
  })
})
