<!-- A page, standing up off the card: the art of the résumé card. -->
<div class="sheet back"></div>
<div class="sheet front">
    <i class="title"></i><i></i><i></i><i class="short"></i>
    <div class="stats"><b></b><b></b><b></b></div>
    <i></i><i class="short"></i>
</div>

<style>
    .sheet {
        position: absolute;
        left: 50%;
        top: 1.4rem;
        width: 8.6rem;
        height: 11rem;
        margin-left: -4.3rem;
        border-radius: 0;
        border: 1px solid #1d4a33;
        background: #08110c;
        box-shadow: 0 16px 30px -12px #000;
        transform: rotateX(18deg) rotateY(-16deg);
        transition: transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
    }
    .back {
        opacity: 0.65;
        transform: translate(1.6rem, -0.4rem) rotateX(18deg) rotateY(-16deg) rotate(6deg);
    }
    .front {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        padding: 0.9rem;
        box-sizing: border-box;
    }
    :global(.plain:hover) .front {
        transform: translateY(-0.5rem) rotateX(6deg) rotateY(-6deg);
    }
    :global(.plain:hover) .back {
        transform: translate(2.6rem, -0.2rem) rotateX(14deg) rotateY(-16deg) rotate(11deg);
    }
    .sheet i {
        height: 4px;
        border-radius: 2px;
        background: #2f5a43;
    }
    .sheet .title {
        width: 70%;
        height: 9px;
        background: #4af2a1;
    }
    .sheet .short {
        width: 60%;
    }
    .stats {
        display: flex;
        gap: 0.3rem;
        margin: 0.2rem 0;
    }
    .stats b {
        flex: 1;
        height: 1.5rem;
        border-radius: 0.25rem;
        border: 1px solid #ffb454;
    }
</style>
