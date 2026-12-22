// Local deterministic decoder: no imagery emitted, copied or analyzed by AI.
// Input: newline-delimited paths; output: one TSV row per file.
#include <libavformat/avformat.h>
#include <libavcodec/avcodec.h>
#include <libavutil/log.h>
#include <libswscale/swscale.h>
#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define SIDE 32
struct Stats {
    int frames, width, height, min, max, maxdelta;
    int previous[SIDE * SIDE];
    struct SwsContext *sws;
};
static int frame_stats(struct Stats *s, const AVFrame *f) {
    uint8_t grey[SIDE * SIDE + 64];
    uint8_t *dest[] = {grey};
    int strides[] = {SIDE};
    if (f->width < 1 || f->height < 1 || f->width > 180 || f->height > 180)
        return AVERROR_INVALIDDATA;
    if (s->frames && (s->width != f->width || s->height != f->height))
        return AVERROR_INVALIDDATA;
    s->width = f->width;
    s->height = f->height;
    s->sws = sws_getCachedContext(s->sws, f->width, f->height, f->format,
                                 SIDE, SIDE, AV_PIX_FMT_GRAY8, SWS_AREA,
                                 NULL, NULL, NULL);
    if (!s->sws) return AVERROR(EINVAL);
    if (sws_scale(s->sws, (const uint8_t * const *)f->data, f->linesize,
                  0, f->height, dest, strides) != SIDE)
        return AVERROR_INVALIDDATA;
    int delta = 0;
    for (int i = 0; i < SIDE * SIDE; ++i) {
        const int p = grey[i];
        if (p < s->min) s->min = p;
        if (p > s->max) s->max = p;
        if (s->frames) delta += abs(p-s->previous[i]);
        s->previous[i] = p;
    }
    if (delta > s->maxdelta) s->maxdelta = delta;
    ++s->frames;
    return 0;
}
static int consume(AVCodecContext *ctx, AVFrame *f, struct Stats *s) {
    int rc;
    while ((rc = avcodec_receive_frame(ctx, f)) == 0) {
        rc = frame_stats(s, f);
        av_frame_unref(f);
        if (rc < 0) return rc;
    }
    return rc == AVERROR(EAGAIN) || rc == AVERROR_EOF ? 0 : rc;
}
static int check(const char *path) {
    AVFormatContext *fmt = NULL;
    AVCodecContext *ctx = NULL;
    AVPacket *pkt = av_packet_alloc();
    AVFrame *f = av_frame_alloc();
    struct Stats s = {.min=255};
    int rc = 0, stream = -1;
    const AVCodec *codec = NULL;
    if (!pkt || !f) { rc=AVERROR(ENOMEM); goto done; }
    rc=avformat_open_input(&fmt,path,NULL,NULL);
    if (rc < 0) goto done;
    rc=avformat_find_stream_info(fmt,NULL);
    if (rc < 0) goto done;
    stream=av_find_best_stream(fmt,AVMEDIA_TYPE_VIDEO,-1,-1,&codec,0);
    if (stream < 0) {rc=stream; goto done;}
    ctx=avcodec_alloc_context3(codec);
    if (!ctx) {rc=AVERROR(ENOMEM); goto done;}
    rc=avcodec_parameters_to_context(ctx,fmt->streams[stream]->codecpar);
    if (rc < 0) goto done;
    ctx->thread_count=1;
    ctx->err_recognition=AV_EF_EXPLODE|AV_EF_CRCCHECK;
    rc=avcodec_open2(ctx,codec,NULL);
    if (rc < 0) goto done;
    while ((rc=av_read_frame(fmt,pkt))>=0) {
        if (pkt->stream_index==stream) {
            rc=avcodec_send_packet(ctx,pkt);
            if (rc<0) goto done;
            rc=consume(ctx,f,&s);
            if (rc<0) goto done;
        }
        av_packet_unref(pkt);
    }
    if (rc!=AVERROR_EOF) goto done;
    rc=avcodec_send_packet(ctx,NULL);
    if(rc<0) goto done;
    rc=consume(ctx,f,&s);
    if (rc>=0 && (!s.frames || (fmt->streams[stream]->nb_frames > 0 && fmt->streams[stream]->nb_frames != s.frames))) rc=AVERROR_INVALIDDATA;
  done:;
    const char *ext=strrchr(path,'.');
    const int clip=ext && !strcmp(ext,".mp4");
    const char *status=rc<0?"decode-error":s.max-s.min<16?"near-flat":
        clip && s.frames<2?"single-frame":clip && !s.maxdelta?"unchanged":"ok";
    printf("%s\t%s\t%d\t%d\t%d\t%d\t%d\t%d\t%d\n",path,status,s.frames,s.width,s.height,
            s.min,s.max,s.maxdelta,rc);
    fflush(stdout);
    sws_freeContext(s.sws);
    av_packet_free(&pkt);
    av_frame_free(&f);
    avcodec_free_context(&ctx);
    avformat_close_input(&fmt);
    return rc<0;
}
int main(void) {
    char path[4096];
    int failed=0;
    av_log_set_level(AV_LOG_ERROR);
    puts("path\tstatus\tframes\twidth\theight\tminLuma\tmaxLuma\tmaxFrameDelta\terrorCode");
    while(fgets(path,sizeof(path),stdin)) {
        size_t n=strlen(path);
        if(n && path[n-1]=='\n') path[--n]='\0';
        if(!n) continue;
        if(n==sizeof(path)-1) {fputs("Input path too long\n",stderr);return 2;}
        failed |= check(path);
    }
    return failed?1:0;
}
