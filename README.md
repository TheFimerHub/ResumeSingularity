# Resume Singularity - Frontend

Frontend приложение для платформы Resume Singularity, построенное на React + Vite.

## 🚀 Быстрый старт

### Разработка

```bash
npm install
npm run dev
```

### Production сборка

```bash
npm run build
npm run preview
```

## 🐳 Docker

### Сборка и запуск через Docker

```bash
# Сборка образа
docker build -t resume-singularity .

# Запуск контейнера
docker run -p 80:80 resume-singularity
```

### Docker Compose

```bash
# Запуск через docker-compose
docker-compose up -d --build

# Просмотр логов
docker-compose logs -f

# Остановка
docker-compose down
```

## 📘 Передача проекта

- [Историческая передача проекта](./docs/archive/DEVELOPER_HANDOFF.md) описывает состояние на момент передачи. Текущие маршруты объявлены в [src/App.jsx](./src/App.jsx).
- [Материалы релизов](./docs/releases/) содержат отчёты, патч 1.0.8 и чеклист 1.0.9.
- [Архив](./docs/archive/) содержит ранний прототип резюме и экспорты Figma для «Моих заявок».
- Витрина дизайн-системы доступна по `/design-system/` при запуске `npm run dev`. Основная команда сборки собирает приложение.

## 📁 Структура проекта

```
src/
├── components/     # React компоненты
├── pages/          # Страницы приложения
├── services/       # API сервисы
├── config/         # Конфигурация
└── assets/         # Статические ресурсы
```

## 🔧 Технологии

- React 19
- Vite 7
- React Router DOM 7
- Nginx (для production)

## 🌐 API

В режиме разработки Vite проксирует `/api/v1` на origin, заданный в [vite.config.js](./vite.config.js). Префикс прокси можно задать через `API_PROXY_PREFIX`.

В production клиент использует `/api/v1/` относительно базового пути приложения либо `VITE_API_BASE_URL`, заданный при сборке. Маршрутизация API для относительного адреса настраивается на уровне окружения. Встроенный [nginx.conf](./nginx.conf) обслуживает фронтенд.

## 📝 Основные функции

- Просмотр списка студентов
- Детальные резюме студентов
- Портфолио проектов
- Система аутентификации
- Защищенные маршруты

## 🔐 Аутентификация

Страница входа находится по адресу `/login`.

## 📦 Развертывание

Приложение готово к развертыванию через Docker. Используйте `docker-compose.yml` для production окружения.
