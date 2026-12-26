<p align="center"><img src="https://img.shields.io/badge/Obsidian-1.13.1%2B-288653?logo=obsidian&amp;logoColor=white" alt="Obsidian 1.13.1+"></p>

<p align="center">
  <img src="docs/readme/cover.png" alt="Oxill Visited Places for Obsidian" width="100%">
</p>

<p align="center"><a href="README.md">English</a> · <a href="README.ru.md">Русский</a> · <a href="README.zh-CN.md">简体中文</a><br>
<a href="#演示">演示</a> · <a href="#快速入门新手">快速入门：新手</a> · <a href="#快速入门进阶">快速入门：进阶</a> · <a href="#支持">支持</a> · <a href="LICENSE">MIT 许可证</a></p>

Oxill Visited Places 让你在 Obsidian 中创建**个人地点地图**。保存想去或已经去过的地点，并添加照片、介绍和自己的感受。

你可以通过 Yandex Maps 或 Google Maps 链接添加地点，也可以在地图上选点手动添加。每个地点都保存为普通的 Markdown 笔记。内置地点库方便你查找地点，并在计划前往和已经到访的地点之间切换。

## 演示

<p align="center"><img src="docs/readme/demo.gif" alt="通过地图链接添加地点的演示" width="100%"></p>
<p align="center"><em>通过地图链接添加地点的演示</em></p>

## 快速入门：新手

### 1. 安装插件

需要桌面版 Obsidian 1.13.1 或更新版本。

在 Obsidian 中打开**设置 → 第三方插件 → 浏览**，找到、安装并启用 [Oxill Forms](https://community.obsidian.md/plugins/oxill-forms)（0.2.4+）和 [Oxill Visited Places](https://community.obsidian.md/plugins/oxill-visited-places)。

Oxill Forms 提供用于创建和编辑地点卡片的表单。所需表单会自动创建。

### 2. 添加第一个地点

点击侧边栏图标或运行 **Open places map** 命令打开地图。点击 **Add place**，选择 Yandex Maps 或 Google Maps，然后粘贴地点链接。

<p align="center"><img src="docs/readme/01-place-review.png" alt="在 Oxill Forms 中检查地点信息后保存" width="100%"></p>
<p align="center"><em>在 Oxill Forms 中检查地点信息后保存</em></p>

检查表单中的信息，补充自己的笔记，然后点击 **Submit**。地点会出现在地图和地点库中。

<p align="center"><img src="docs/readme/02-map-place.png" alt="已保存的地点：地图标记、照片和详情卡片" width="100%"></p>
<p align="center"><em>已保存的地点：地图标记、照片和详情卡片</em></p>

### 3. 浏览自己的地图

在地图和地点库之间切换，打开地点卡片，并按 **Want to visit**（想去）或 **Visited**（已到访）筛选。要修改地点信息，打开卡片并点击 **Edit**。

<p align="center"><img src="docs/readme/03-library.png" alt="带搜索和状态筛选的地点库" width="100%"></p>
<p align="center"><em>带搜索和状态筛选的地点库</em></p>

你也可以手动添加地点：右键点击地图上的位置，选择 **Add place here**。

<p align="center"><img src="docs/readme/04-manual-place.png" alt="地图右键菜单中的 Add place here 命令" width="100%"></p>
<p align="center"><em>地图右键菜单中的 Add place here 命令</em></p>

## 快速入门：进阶

- **批量导入。** 每行输入一个链接，最多 25 个。已经保存的地点会被跳过。取消导入时，已经添加的笔记会保留。

  <p align="center"><img src="docs/readme/05-batch-import.png" alt="批量导入链接的表单" width="100%"></p>
  <p align="center"><em>批量导入链接的表单</em></p>

- **照片。** 上传自己的图片，或将地点卡片中的照片保存到仓库。保存文件夹和在线照片的显示可以分别设置。
- **标记。** 为每种状态选择图标、标记颜色和图标颜色。

  <p align="center"><img src="docs/readme/06-status-markers.png" alt="两种状态的标记图标和颜色设置" width="100%"></p>
  <p align="center"><em>两种状态的标记图标和颜色设置</em></p>

- **存储。** 地点默认保存在 <code>Places</code> 文件夹中。坐标、地址、状态和照片保存在 Markdown 笔记的属性中，个人感受保存在正文中。修改文件夹不会移动已有笔记。这些数据也可以用于 Bases。

  <p align="center"><img src="docs/readme/07-place-note.png" alt="地点 Markdown 笔记的属性" width="100%"></p>
  <p align="center"><em>地点 Markdown 笔记的属性</em></p>

- **Oxill Forms 集成。** 插件会自动创建四个所需表单。如果重命名或移动这些表单，请在 Visited Places 设置中更新相应引用。

  <p align="center"><img src="docs/readme/08-forms-connector.png" alt="Oxill Forms 连接器中的表单位置和名称" width="100%"></p>
  <p align="center"><em>Oxill Forms 连接器中的表单位置和名称</em></p>

<p align="center"><img src="docs/readme/settings-full-vertical.png" alt="完整插件设置" width="60%"></p>
<p align="center"><em>完整插件设置</em></p>

## 支持

- [GitHub Issues](https://github.com/oxilldat/oxill-visited-places/issues) — 报告问题或提出功能建议。
- [Telegram](https://t.me/oxilldat) — 新闻和更新。
- [Boosty](https://boosty.to/oxilldat) — 支持开发。
- [YouTube](https://www.youtube.com/@oxilldat) — 视频。
