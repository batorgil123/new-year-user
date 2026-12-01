This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deployment (AWS)

Төсөл `output: "standalone"` + `Dockerfile`-тай тул Docker ажиллуулдаг ямар ч AWS үйлчилгээнд (App Runner, ECS Fargate, EC2) deploy хийж болно.

### 1. Image build хийх

`NEXT_PUBLIC_API_URL` нь **build үед** bundle-д шингэдэг тул build-arg-аар заавал өгнө (deploy хийсэн backend-ийн хаяг):

```bash
docker build \
  --build-arg NEXT_PUBLIC_API_URL=https://<backend-domain>/api \
  -t summer-event-app .
```

### 2. ECR рүү push хийх

```bash
aws ecr create-repository --repository-name summer-event-app
aws ecr get-login-password --region <region> \
  | docker login --username AWS --password-stdin <account-id>.dkr.ecr.<region>.amazonaws.com
docker tag summer-event-app:latest <account-id>.dkr.ecr.<region>.amazonaws.com/summer-event-app:latest
docker push <account-id>.dkr.ecr.<region>.amazonaws.com/summer-event-app:latest
```

> Apple Silicon дээр build хийж байгаа бол `docker build --platform linux/amd64 ...` гэж заана (AWS-ийн x86 instance-д зориулж).

### 3. Ажиллуулах

- **App Runner** (хамгийн хялбар): ECR image-ээ зааж, port **3000** гэж тохируулна. HTTPS domain автоматаар олгоно.
- **ECS Fargate**: task definition-д ECR image + container port 3000, ALB-ийн ард байрлуулна.

Container port: **3000**. API хаяг өөрчлөгдвөл image-ээ шинэ `--build-arg`-тай дахин build хийх шаардлагатай (runtime env-ээр солигдохгүй).

Мөн backend-ийн `CORS_ORIGINS`-д энэ app-ийн deploy домэйнийг нэмэхээ мартуузай.

## Winter Galaxy

Портал одоо TechPack-ийн 5 жилийн ой, шинэ жилийн нүүр, гацуур, хөтөч болон шинэ багийг харуулна. Frontend болон NestJS backend-ийг хамт шинэчилнэ. Одоогийн MongoDB, имэйл нэвтрэлт, `NEXT_PUBLIC_API_URL` тохиргоог ашиглана.

- Ажилд орсон огноо, баг, жилийн онцлох мөчүүдийг админы bearer токентой `POST /api/winter/profile` endpoint-оор ажилтны имэйлээр бүртгэнэ. Жишээ payload: `{"email":"employee@example.com","hiredOn":"2024-05-20","team":"Aurora","highlights":["2026 · Төслийн нээлтэд оролцов"]}`. Талбар бүрийг дангаар нь шинэчилж болно.
- Хөтөлбөр болон тоглоомын батлагдсан мэдээллийг `src/components/portal/WinterGalaxy.tsx` дахь «Баярын хөтөч» хэсэгт оруулна.
- Асуултын хариулт Улаанбаатарын хуанлийн өдрөөр нэг удаа MongoDB-д хадгалагдана. Захидал 1–7 тэмдэгттэй хочоор нэвтэрсэн оролцогчдод харагдана. Туршилтын хөтөлбөр, багийн хуваарилалт, гацуурын хоёр хуудсыг жишээ гэж тэмдэглэсэн. Бодит баг оноогдмогц жишээ багийг орлоно.
