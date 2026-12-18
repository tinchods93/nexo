// El orden determina las primeras reacciones visibles en el selector.
export const groups={
 'Frecuentes':'🚀 🛸 ❤️ 😂 👍 🔥 🎉 👀',
 'Caritas':'😀 😁 😅 🤣 😊 😎 😍 🥹 🤔 🫡 🥳 😭 😱 🤯 😬 😴',
 'Gestos':'👋 🙌 👏 🤝 🙏 💪 🤞 👌 👎 🫶 🤙 ✌️ 👉 👇 🤘 🖖',
 'Espacio':'🛰️ 🌍 🪐 🌙 ⭐ 🌟 ☄️ 👽 👾 🧑‍🚀 🌌 🌞 🌠 🛩️ ✈️ 🚁',
 'Equipo':'💜 💙 💚 🧡 🥰 ✨ 💯 🏆 ✅ ❌ ⚠️ 🐛 🛠️ 💡 💻 🎯',
 'Pausa':'☕ 🧉 🍕 🍔 🍻 🍰 🎂 🎮 🐱 🐶 🦄 🐸 🎵 🎸 🕺 💃'
}
export const allowed=new Set(Object.values(groups).flatMap(row=>row.split(' ')))
