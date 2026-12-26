import { defineConfig } from 'vitepress'

export default defineConfig({
  lang: 'zh-CN',
  title: 'NeverMiss 文档',
  titleTemplate: ':title | NeverMiss 智群闪醒',
  description: 'NeverMiss（智群闪醒）开源自托管 AI 群聊工作台官方用户手册：部署指南、通用 Webhook 接入、飞书适配、配置说明、安全边界与 FAQ。',
  base: '/NeverMiss-docs/',
  cleanUrls: true,
  lastUpdated: true,

  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/NeverMiss-docs/logo.svg' }],
    ['meta', { name: 'theme-color', content: '#2563eb' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:title', content: 'NeverMiss 智群闪醒 — 官方用户手册' }],
    ['meta', { property: 'og:description', content: '开源自托管 AI 群聊工作台：部署指南、Webhook 接入、飞书适配、配置参考、安全边界与 FAQ。' }]
  ],

  themeConfig: {
    logo: '/logo.svg',
    siteTitle: 'NeverMiss',

    nav: [
      { text: '部署指南', link: '/guide/deployment', activeMatch: '/guide/deployment' },
      {
        text: '消息源接入',
        activeMatch: '/guide/(webhook|feishu)',
        items: [
          { text: '通用 Webhook 接入', link: '/guide/webhook' },
          { text: '飞书应用适配', link: '/guide/feishu' }
        ]
      },
      { text: '配置说明', link: '/reference/configuration', activeMatch: '/reference/' },
      { text: '安全边界', link: '/security/boundaries', activeMatch: '/security/' },
      { text: 'FAQ', link: '/faq/', activeMatch: '/faq/' },
      {
        text: 'v0.1.0',
        items: [
          { text: '主仓库 (NeverMiss)', link: 'https://github.com/Belief215/NeverMiss' },
          { text: '变更日志 (CHANGELOG)', link: 'https://github.com/Belief215/NeverMiss/blob/main/CHANGELOG.md' },
          { text: '安全策略 (SECURITY)', link: 'https://github.com/Belief215/NeverMiss/blob/main/SECURITY.md' }
        ]
      }
    ],

    sidebar: [
      {
        text: '开始使用',
        collapsed: false,
        items: [
          { text: '概览与三端架构', link: '/guide/overview' },
          { text: '部署指南', link: '/guide/deployment' }
        ]
      },
      {
        text: '消息源接入',
        collapsed: false,
        items: [
          { text: '通用 Webhook 接入', link: '/guide/webhook' },
          { text: '飞书应用适配', link: '/guide/feishu' }
        ]
      },
      {
        text: '配置、安全与排障',
        collapsed: false,
        items: [
          { text: '配置说明与环境变量', link: '/reference/configuration' },
          { text: '安全边界与生产清单', link: '/security/boundaries' },
          { text: '常见问题（FAQ）', link: '/faq/' }
        ]
      }
    ],

    socialLinks: [
      { icon: 'github', link: 'https://github.com/Belief215/NeverMiss' }
    ],

    editLink: {
      pattern: 'https://github.com/Belief215/NeverMiss-docs/edit/main/docs/:path',
      text: '在 GitHub 上编辑此页'
    },

    footer: {
      message: '基于 Apache-2.0 协议开源 · 面向 NeverMiss v0.1.0 开源自托管版本',
      copyright: 'Copyright © 2026 NeverMiss Contributors'
    },

    outline: {
      level: [2, 3],
      label: '本页目录'
    },

    docFooter: {
      prev: '上一篇',
      next: '下一篇'
    },

    lastUpdated: {
      text: '最后更新于',
      formatOptions: {
        dateStyle: 'short',
        timeStyle: 'short'
      }
    },

    darkModeSwitchLabel: '外观',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式',
    sidebarMenuLabel: '目录',
    returnToTopLabel: '回到顶部',

    search: {
      provider: 'local',
      options: {
        locales: {
          root: {
            translations: {
              button: {
                buttonText: '搜索手册',
                buttonAriaLabel: '搜索手册'
              },
              modal: {
                noResultsText: '未找到相关内容',
                resetButtonTitle: '清除查询条件',
                footer: {
                  selectText: '选择',
                  navigateText: '切换',
                  closeText: '关闭'
                }
              }
            }
          }
        }
      }
    }
  }
})
